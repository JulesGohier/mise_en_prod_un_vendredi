package miseenprod;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.json.JsonString;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

/**
 * Contrôle de config/catalogue.json (lot L1), à relancer après chaque retouche des textes :
 * composants, libellés (22 caractères, pas de doublon), phrases, paires pièges, compositions par geste
 * (un geste au plus gestureMax fois par panneau, décision du 30 nov. 2026), grille de 5 × 4 à toutes les étapes.
 * Format : SPEC_LOTS.md, lot L1.
 */
class CatalogueTest {

    static final Path CONFIG = Path.of("..", "config");
    static final Path CATALOGUE_TS = Path.of("..", "frontend", "mise-en-prod-ui", "src", "catalogue.ts");
    /** Un seul but possible : ni {v} ni values. */
    static final Set<String> SANS_VALEUR = Set.of("MpPoussoir", "MpChampignon", "MpSousCapot", "MpMaintien",
            "MpPompe", "MpRadar", "MpAiguille", "MpRelier", "MpCollecteurs", "MpDynamo");
    /** Buts à écrire dans l'entrée : pas de plage ni d'options où les tirer. */
    static final Set<String> VALUES_REQUISES = Set.of("MpTige", "MpBascule", "MpCase", "MpCle", "MpJoystick",
            "MpDiodes", "MpManivelle", "MpMolettes", "MpCadran", "MpPave", "MpTerminal", "MpPads", "MpSchema");
    /** Buts dits autrement que leur valeur : chaque but porte son say. */
    static final Set<String> SAY_REQUIS = Set.of("MpTige", "MpBascule", "MpCase", "MpCle", "MpJoystick",
            "MpDiodes", "MpSchema");
    static final Set<String> BASCULES = Set.of("MpTige", "MpBascule", "MpCase", "MpCle");

    final JsonObject cat = lire("catalogue.json");
    final JsonObject comps = cat.getJsonObject("components");
    final JsonObject launch = cat.getJsonObject("launch");
    final List<JsonObject> commands = cat.getJsonArray("commands").getValuesAs(JsonObject.class);
    final List<JsonObject> demo = cat.getJsonArray("demo").getValuesAs(JsonObject.class);
    final List<JsonObject> stages = lire("etapes.json").getJsonArray("stages").getValuesAs(JsonObject.class);

    static JsonObject lire(String nom) {
        try (JsonReader r = Json.createReader(Files.newBufferedReader(CONFIG.resolve(nom)))) {
            return r.readObject();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    JsonObject comp(JsonObject e) {
        return comps.getJsonObject(e.getString("component"));
    }

    /** Le geste d'une entrée : appuyer, tourner, taper… (clé gesture de son composant). */
    String geste(JsonObject e) {
        return comp(e).getString("gesture");
    }

    Map<String, Integer> compter(List<JsonObject> entrees) {
        Map<String, Integer> n = new HashMap<>();
        entrees.forEach(e -> n.merge(geste(e), 1, Integer::sum));
        return n;
    }

    @Test
    void lesComposantsSontCeuxDeCatalogueTs() throws IOException {
        Matcher m = Pattern.compile("tag: '(\\w+)'.*?logic: '([^']+)', footprint: '([^']+)'")
                .matcher(Files.readString(CATALOGUE_TS));
        Map<String, String> attendu = new TreeMap<>();
        Map<String, String> lu = new TreeMap<>();
        while (m.find()) attendu.put(m.group(1), m.group(2) + " " + m.group(3));
        comps.forEach((tag, c) -> lu.put(tag, c.asJsonObject().getString("logic") + " " + c.asJsonObject().getString("footprint")));
        assertEquals(38, attendu.size());
        assertEquals(attendu, lu);
    }

    @Test
    void chaqueComposantADesEntreesEtAucuneNEstInconnue() {
        Set<String> vus = new TreeSet<>();
        commands.forEach(e -> vus.add(e.getString("component")));
        demo.forEach(e -> vus.add(e.getString("component")));
        vus.add(launch.getString("component"));
        assertEquals(new TreeSet<>(comps.keySet()), vus);
    }

    @Test
    void libellesDe22CaracteresAuPlusEtSansDoublon() {
        List<String> libelles = new ArrayList<>();
        commands.forEach(e -> libelles.add(e.getString("label")));
        demo.forEach(e -> libelles.add(e.getString("label")));
        launch.getJsonObject("buttons").values().forEach(v -> libelles.add(((JsonString) v).getString()));
        Set<String> vus = new HashSet<>();
        for (String l : libelles) {
            assertTrue(l.codePointCount(0, l.length()) <= 22, "plus de 22 caractères : " + l);
            // la gravure est en capitales : la casse ne distingue pas deux libellés
            assertTrue(vus.add(l.toLowerCase(Locale.ROOT)), "en double : " + l);
        }
    }

    @Test
    void phrasesEtButs() {
        List<JsonObject> toutes = new ArrayList<>(commands);
        toutes.addAll(demo);
        for (JsonObject e : toutes) {
            String c = e.getString("component");
            String label = e.getString("label");
            if (comp(e).getString("logic").equals("affichage")) {
                assertFalse(e.containsKey("phrase") || e.containsKey("values"), "écran sans phrase ni but : " + label);
                continue;
            }
            String p = e.getString("phrase");
            // l'ordre désigne la plaque par son seul libellé (REGLES.md § 3)
            assertTrue(p.toLowerCase(Locale.ROOT).contains(label.toLowerCase(Locale.ROOT)), "libellé absent de la phrase : " + label);
            assertEquals(!SANS_VALEUR.contains(c), p.contains("{v}"), "{v} : " + label);
            assertEquals(c.equals("MpDiodes"), p.contains("{d}"), "{d} : " + label);
            if (VALUES_REQUISES.contains(c)) assertTrue(e.containsKey("values"), "values requises : " + label);
            if (SANS_VALEUR.contains(c)) assertFalse(e.containsKey("values"), "but unique, pas de values : " + label);
            if (!e.containsKey("values")) continue;
            Set<String> valeurs = new HashSet<>();
            for (JsonValue v : e.getJsonArray("values")) {
                boolean objet = v.getValueType() == JsonValue.ValueType.OBJECT;
                assertEquals(SAY_REQUIS.contains(c), objet, "say : " + label);
                if (objet) assertFalse(v.asJsonObject().getString("say").isBlank(), "say vide : " + label);
                assertTrue(valeurs.add((objet ? v.asJsonObject().get("value") : v).toString()), "but en double : " + label);
            }
            assertFalse(valeurs.isEmpty(), "values vide : " + label);
            if (BASCULES.contains(c)) assertEquals(Set.of("true", "false"), valeurs, "bascule : " + label);
        }
    }

    @Test
    void pairesPieges() {
        Map<String, List<String>> paires = new TreeMap<>();
        for (JsonObject e : commands)
            if (e.containsKey("trap")) paires.computeIfAbsent(e.getString("trap"), k -> new ArrayList<>()).add(e.getString("component"));
        paires.forEach((p, cs) -> assertTrue(cs.size() == 2 && cs.get(0).equals(cs.get(1)), "paire " + p + " : " + cs));
        demo.forEach(e -> assertFalse(e.containsKey("trap"), "pas de paire piège en démo : " + e.getString("label")));
        for (int i = 0; i + 1 < stages.size(); i++) {
            int besoin = stages.get(i).getInt("trapPairs") + stages.get(i + 1).getInt("trapPairs");
            assertTrue(paires.size() >= besoin, "paires pièges pour " + stages.get(i).getString("id") + " et la suivante");
        }
    }

    @Test
    void boutonDeLancement() {
        assertEquals("appuyer", geste(launch));
        Set<String> ids = new TreeSet<>();
        stages.forEach(s -> ids.add(s.getString("id")));
        assertEquals(ids, new TreeSet<>(launch.getJsonObject("buttons").keySet()));
        assertFalse(cat.getJsonArray("exclamations").isEmpty());
    }

    @Test
    void chaqueComposantAUnGeste() {
        Set<String> gestes = Set.of("appuyer", "maintenir", "marteler", "basculer", "cocher", "tourner", "glisser", "compter",
                "taper", "écrire", "allumer", "viser", "arrêter", "brancher", "couper", "insérer", "diriger", "tracer", "badger",
                "relier", "enchaîner", "lire");
        comps.forEach((tag, c) -> assertTrue(gestes.contains(c.asJsonObject().getString("gesture", "")), "geste de " + tag));
        // REGLES.md § 4 : l'état final de ces composants est jugé après settleMs sans contact (décision du 30 nov. 2026)
        Set<String> attente = new TreeSet<>();
        comps.forEach((tag, c) -> { if (c.asJsonObject().getBoolean("settle", false)) attente.add(tag); });
        assertEquals(new TreeSet<>(Set.of("MpCompteur", "MpPotar", "MpLevierCrans", "MpVanne", "MpCurseur", "MpManivelle",
                "MpSelecteur", "MpDiodes", "MpDip", "MpMatrice", "MpMixage")), attente);
    }

    @Test
    void compositionsParGeste() {
        Map<String, Integer> dispo = compter(commands);
        // hors paire piège : une étape sans paire (cahier, développement) ne tire que celles-là
        Map<String, Integer> sansPiege = compter(commands.stream().filter(e -> !e.containsKey("trap")).toList());
        Map<String, Integer> dispoDemo = compter(demo);
        List<Integer> paires = new ArrayList<>();
        List<Map<String, Integer>> besoins = new ArrayList<>();
        for (JsonObject s : stages) {
            String id = s.getString("id");
            int max = s.getInt("gestureMax");
            int equipe = 0;
            Map<String, Integer> besoin = new HashMap<>();
            for (var g : s.getJsonObject("composition").entrySet()) {
                int n = ((JsonNumber) g.getValue()).intValue();
                assertTrue(dispo.containsKey(g.getKey()) || dispoDemo.containsKey(g.getKey()), id + " : geste inconnu " + g.getKey());
                assertTrue(n > 0 && n <= 3 * max, id + ", " + g.getKey() + " : " + n + " pour trois panneaux, " + max + " au plus chacun");
                equipe += n;
                besoin.put(g.getKey(), n); // le bouton de lancement est en plus, hors composition (30 nov. 2026, soir)
            }
            int commandes = equipe / 3;
            // grille fixe (REGLES.md § 3) : 5 × 4 partout depuis le 30 nov. 2026, 1 case par commande, les cases libres en plaques vides
            assertEquals(List.of(5, 4), List.of(s.getInt("cols"), s.getInt("rows")), "grille : " + id);
            assertEquals(0, equipe % 3, "chaque panneau a autant de commandes : " + id);
            assertTrue(commandes + 1 <= s.getInt("cols") * s.getInt("rows"), "plus de commandes et de lancement que de cases : " + id);
            assertTrue(max == 1 || id.equals("prod"), "un geste au plus une fois par panneau, deux en prod : " + id);
            int lues = s.getInt("ordersPerPlayer") * s.getInt("actionsPerOrder");
            JsonObject split = s.getJsonObject("split");
            assertEquals(lues, split.getInt("own") + split.getInt("first") + split.getInt("second"), "split : " + id);
            // en prod tout sert : chaque joueur lit autant d'actions qu'un panneau a de commandes (REGLES.md § 4)
            if (id.equals("prod")) assertEquals(lues, commandes, "en prod, tout sert");
            if (id.equals("demo")) besoin.forEach((k, n) -> assertTrue(dispoDemo.getOrDefault(k, 0) >= n, "démo, " + k + " : il en faut " + n));
            else {
                besoins.add(besoin);
                paires.add(s.getInt("trapPairs"));
            }
        }
        // aucun libellé dans deux étapes qui se suivent : chaque geste doit couvrir deux étapes voisines
        for (int i = 0; i + 1 < besoins.size(); i++) {
            Map<String, Integer> somme = new HashMap<>(besoins.get(i));
            besoins.get(i + 1).forEach((k, n) -> somme.merge(k, n, Integer::sum));
            int etape = i + 1;
            Map<String, Integer> d = paires.get(i) + paires.get(i + 1) == 0 ? sansPiege : dispo;
            somme.forEach((k, n) -> assertTrue(d.getOrDefault(k, 0) >= n,
                    k + " : il en faut " + n + " pour les étapes " + etape + " et " + (etape + 1) + ", il y en a " + d.getOrDefault(k, 0)));
        }
    }
}
