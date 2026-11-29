package miseenprod.results;

import static jakarta.json.JsonValue.ValueType.FALSE;
import static jakarta.json.JsonValue.ValueType.NULL;
import static jakarta.json.JsonValue.ValueType.NUMBER;
import static jakarta.json.JsonValue.ValueType.OBJECT;
import static jakarta.json.JsonValue.ValueType.STRING;
import static jakarta.json.JsonValue.ValueType.TRUE;
import static java.nio.charset.StandardCharsets.UTF_8;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonArrayBuilder;
import jakarta.json.JsonException;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonObjectBuilder;
import jakarta.json.JsonReader;
import jakarta.json.JsonValue;
import jakarta.json.JsonValue.ValueType;
import jakarta.json.JsonWriter;
import jakarta.json.JsonWriterFactory;
import jakarta.json.stream.JsonGenerator;
import java.io.IOException;
import java.io.StringReader;
import java.io.StringWriter;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import miseenprod.engine.Engine;
import miseenprod.engine.GameState;

/**
 * Les résultats validés d'un poste (lot L10, REGLES.md § 4 et § 9) : un tableau JSON dans {@code resultats.json},
 * sans base de données. Le même format sert à l'export et à l'import : le classement commun s'obtient en important
 * les fichiers des autres postes. Chaque résultat a un {@code id} tiré à la validation ; un {@code id} déjà connu
 * est ignoré, donc un fichier importé deux fois ne compte qu'une fois.
 *
 * <p>Le fichier est relu au démarrage (CL-23) et réécrit en entier à chaque ajout : d'abord dans un fichier
 * temporaire écrit jusqu'au disque, puis renommé à la place de l'ancien. Un arrêt brutal laisse l'ancien ou le
 * nouveau, jamais un fichier coupé. Les appels arrivent tous par la file de la partie : rien n'est partagé entre fils.
 */
public final class Resultats {

    static final String FICHIER = "resultats.json";
    private static final JsonWriterFactory JOLI = Json.createWriterFactory(Map.of(JsonGenerator.PRETTY_PRINTING, true));
    /** REGLES.md § 4, sur le message {@code result} de chaque résultat. */
    private static final Comparator<JsonObject> PAR_RESULTAT = Comparator.comparing(r -> r.getJsonObject("result"), Engine.RANKING);
    private static final List<String> COMPTES = List.of("timeMs", "penaltyMs", "finalMs", "errors", "expired", "actions");

    private final Path fichier;
    private final List<JsonObject> liste = new ArrayList<>();
    private final Set<String> ids = new HashSet<>();

    private Resultats(Path fichier) {
        this.fichier = fichier;
    }

    /** Relit {@code resultats.json} de ce dossier s'il existe. Illisible : exception, pour ne jamais l'écraser. */
    public static Resultats ouvrir(Path dossier) throws IOException {
        Files.createDirectories(dossier);
        Resultats r = new Resultats(dossier.resolve(FICHIER));
        if (Files.exists(r.fichier)) {
            try {
                r.garder(r.nouveaux(lire(Files.readString(r.fichier, UTF_8))));
            } catch (JsonException | IllegalArgumentException e) {
                throw new IOException(r.fichier.toAbsolutePath() + " illisible (" + e.getMessage()
                        + ") : corrigez-le ou déplacez-le avant de redémarrer le serveur", e);
            }
        }
        return r;
    }

    public Path fichier() {
        return fichier;
    }

    /** Tous les résultats connus, dans l'ordre où ils sont arrivés. */
    public List<JsonObject> tous() {
        return List.copyOf(liste);
    }

    public void ajouter(JsonObject resultat) throws IOException {
        importer(Json.createArrayBuilder().add(resultat).build());
    }

    /**
     * Ajoute les résultats dont l'{@code id} est inconnu et rend leur nombre. Tout est vérifié avant d'écrire : un seul
     * objet invalide, et rien n'est ajouté ({@link IllegalArgumentException}).
     */
    public int importer(JsonArray tableau) throws IOException {
        List<JsonObject> n = nouveaux(tableau);
        if (n.isEmpty()) return 0;
        List<JsonObject> tout = new ArrayList<>(liste);
        tout.addAll(n);
        ecrire(tout);
        garder(n);
        return n.size();
    }

    /** Le classement que {@code /classement} montre sans code : ni prénoms, ni graine. */
    public List<JsonObject> classement() {
        return classer(liste).stream().map(r -> Json.createObjectBuilder(r).remove("names").remove("seed").build()).toList();
    }

    // ---------- le format ----------

    /** Le résultat validé de la partie finie dans cet état, ou null s'il n'y en a pas (accueil, abandon). */
    public static JsonObject valide(GameState s, String poste, String journal, boolean unranked, boolean calm) {
        JsonObject result = s.result();
        if (result == null) return null;
        JsonObjectBuilder names = Json.createObjectBuilder();
        s.names().forEach(names::add);
        return Json.createObjectBuilder()
                .add("id", UUID.randomUUID().toString())
                .add("poste", poste)
                .add("validatedAt", Instant.now().toString())
                .add("team", s.team() == null ? JsonValue.NULL : Json.createValue(s.team()))
                .add("names", names)
                .add("seed", s.seed())
                .add("journal", journal)
                .add("unranked", unranked)
                .add("calm", calm)
                .add("result", result)
                .build();
    }

    /** Un fichier de résultats, de ce poste ou d'un autre : un tableau JSON. */
    public static JsonArray lire(String texte) {
        if (texte.startsWith("﻿")) texte = texte.substring(1); // BOM d'un fichier retouché à la main
        try (JsonReader r = Json.createReader(new StringReader(texte))) {
            return r.readArray();
        }
    }

    /**
     * REGLES.md § 4 : les équipes classées d'abord, par {@link Engine#RANKING} (site livré par temps final, puis le
     * moins d'erreurs, puis le moins d'ordres expirés ; site non livré ensuite, par actions, puis le moins d'erreurs),
     * chacune avec son {@code rank} ; à égalité sur tous les critères, le même rang. Puis les équipes hors classement
     * (CL-30, CL-32), dans le même ordre, avec {@code rank} null.
     */
    public static List<JsonObject> classer(List<JsonObject> tous) {
        List<JsonObject> tries = tous.stream()
                .sorted(Comparator.comparing((JsonObject r) -> r.getBoolean("unranked")).thenComparing(PAR_RESULTAT)).toList();
        List<JsonObject> out = new ArrayList<>();
        for (int i = 0; i < tries.size(); i++) {
            JsonObject r = tries.get(i);
            JsonValue rang = JsonValue.NULL;
            if (!r.getBoolean("unranked")) {
                int k = i; // ex aequo : le rang du premier à égalité
                while (k > 0 && PAR_RESULTAT.compare(tries.get(k - 1), r) == 0) k--;
                rang = Json.createValue(k + 1);
            }
            out.add(Json.createObjectBuilder(r).add("rank", rang).build());
        }
        return out;
    }

    // ---------- interne ----------

    private List<JsonObject> nouveaux(JsonArray tableau) {
        List<JsonObject> n = new ArrayList<>();
        Set<String> vus = new HashSet<>(ids);
        for (int i = 0; i < tableau.size(); i++) {
            JsonObject o = verifier(tableau.get(i), i + 1);
            if (vus.add(o.getString("id"))) n.add(o);
        }
        return n;
    }

    private void garder(List<JsonObject> n) {
        liste.addAll(n);
        n.forEach(o -> ids.add(o.getString("id")));
    }

    private void ecrire(List<JsonObject> tout) throws IOException {
        JsonArrayBuilder b = Json.createArrayBuilder();
        tout.forEach(b::add);
        StringWriter texte = new StringWriter();
        try (JsonWriter w = JOLI.createWriter(texte)) {
            w.writeArray(b.build());
        }
        Path tmp = fichier.resolveSibling(FICHIER + ".tmp");
        Files.writeString(tmp, texte.toString(), UTF_8, StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING,
                StandardOpenOption.WRITE, StandardOpenOption.SYNC);
        Files.move(tmp, fichier, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** Ce qu'il faut pour classer, afficher et retrouver la partie (CL-35) ; un fichier vient peut-être d'ailleurs. */
    private static JsonObject verifier(JsonValue v, int n) {
        if (!(v instanceof JsonObject o)) throw invalide(n, "l'objet");
        for (String cle : List.of("id", "poste", "validatedAt", "journal")) exiger(o, cle, n, STRING);
        if (o.getString("id").isBlank()) throw invalide(n, "id");
        exiger(o, "team", n, STRING, NULL);
        exiger(o, "names", n, OBJECT);
        exiger(o, "seed", n, NUMBER);
        exiger(o, "unranked", n, TRUE, FALSE);
        exiger(o, "calm", n, TRUE, FALSE);
        exiger(o, "result", n, OBJECT);
        JsonObject r = o.getJsonObject("result");
        exiger(r, "delivered", n, TRUE, FALSE);
        for (String cle : COMPTES)
            if (!(r.get(cle) instanceof JsonNumber x) || !x.isIntegral() || x.longValue() < 0 || x.longValue() > Integer.MAX_VALUE)
                throw invalide(n, "result." + cle);
        return o;
    }

    private static void exiger(JsonObject o, String cle, int n, ValueType... types) {
        JsonValue x = o.get(cle);
        if (x == null || !List.of(types).contains(x.getValueType())) throw invalide(n, cle);
    }

    private static IllegalArgumentException invalide(int n, String quoi) {
        return new IllegalArgumentException("résultat n° " + n + " : " + quoi + " absent ou invalide");
    }
}
