package miseenprod.results;

import static java.nio.charset.StandardCharsets.UTF_8;

import jakarta.json.Json;
import jakarta.json.JsonException;
import jakarta.json.JsonObject;
import jakarta.json.JsonObjectBuilder;
import jakarta.json.JsonReader;
import java.io.Closeable;
import java.io.IOException;
import java.io.StringReader;
import java.io.Writer;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.function.Consumer;
import miseenprod.engine.Engine;
import miseenprod.engine.GameConfig;
import miseenprod.engine.GameEvent;
import miseenprod.engine.GameEvent.Abort;
import miseenprod.engine.GameEvent.Action;
import miseenprod.engine.GameEvent.Join;
import miseenprod.engine.GameEvent.OpenDemo;
import miseenprod.engine.GameEvent.Pause;
import miseenprod.engine.GameEvent.Penalty;
import miseenprod.engine.GameEvent.Ready;
import miseenprod.engine.GameEvent.RestartDemo;
import miseenprod.engine.GameEvent.Resume;
import miseenprod.engine.GameEvent.Setup;
import miseenprod.engine.GameEvent.SkipToLaunch;
import miseenprod.engine.GameEvent.Tick;
import miseenprod.engine.GameEvent.Validate;
import miseenprod.engine.GameState;
import miseenprod.engine.Outgoing;
import miseenprod.engine.StepResult;

/**
 * Journal du serveur (lot L7) : un fichier JSON Lines par démarrage, de quoi rejouer ses parties avec le moteur
 * (REGLES.md § 3 « Rejouable », CL-35). En tête, les réglages ({@code etapes}, {@code catalogue}) ; puis chaque
 * événement remis au moteur, avec {@code n}, le nombre de tics passés avant lui (les tics ne sont pas écrits un par
 * un) ; enfin des lignes {@code result} (partie finie) et {@code log} (connexions, refus, pauses, erreurs), que la
 * relecture saute. Un fichier par démarrage et non par partie : après {@code Abort} ou {@code Validate}, le moteur
 * garde la numérotation des modules, que seule une relecture depuis le démarrage redonne.
 *
 * <p>Chaque ligne est écrite et vidée aussitôt : un arrêt du serveur ne perd rien (CL-23).
 */
public final class Journal implements Closeable {

    private static final DateTimeFormatter NOM = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH-mm-ss");

    private final Path fichier;
    private final Writer w;

    private Journal(Path fichier, Writer w) {
        this.fichier = fichier;
        this.w = w;
    }

    /** Un nouveau fichier dans ce dossier, nommé d'après l'heure du démarrage ; jamais un fichier existant. */
    public static Journal ouvrir(Path dossier) throws IOException {
        Files.createDirectories(dossier);
        String nom = LocalDateTime.now().format(NOM);
        for (int i = 1; ; i++) {
            Path f = dossier.resolve(nom + (i == 1 ? "" : "-" + i) + ".jsonl");
            try {
                return new Journal(f, Files.newBufferedWriter(f, UTF_8, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE));
            } catch (FileAlreadyExistsException e) {
                // deux démarrages dans la même seconde (tests) : le suivant
            }
        }
    }

    public Path fichier() {
        return fichier;
    }

    /** Une erreur d'écriture ne doit pas arrêter la partie : elle est signalée sur la console. */
    public synchronized void ecrire(JsonObject ligne) {
        try {
            w.write(ligne.toString());
            w.write('\n');
            w.flush();
        } catch (IOException e) {
            System.err.println("journal " + fichier + " : " + e);
        }
    }

    @Override
    public synchronized void close() throws IOException {
        w.close();
    }

    // ---------- les lignes ----------

    /** Première ligne : les réglages de la partie, pour la rejouer à l'identique. */
    public static JsonObject entete(GameConfig config) {
        return Json.createObjectBuilder().add("type", "journal").add("at", Instant.now().toString())
                .add("etapes", config.etapes()).add("catalogue", config.catalogue()).build();
    }

    /** L'objet précédé de {@code n} (tics passés) et {@code at} (heure). */
    public static JsonObject marque(long n, JsonObject o) {
        JsonObjectBuilder b = Json.createObjectBuilder().add("n", n).add("at", Instant.now().toString());
        o.forEach(b::add);
        return b.build();
    }

    public static JsonObject evenement(long n, GameEvent e) {
        return marque(n, json(e));
    }

    static JsonObject json(GameEvent e) {
        return (switch (e) {
            case Tick t -> type("tick");
            case Join j -> type("join").add("seat", j.seat());
            case Ready r -> type("ready").add("seat", r.seat()).add("name", r.name());
            case Action a -> type("action").add("seat", a.seat()).add("module", a.module()).add("payload", a.payload()).add("seq", a.seq());
            case Setup s -> type("setup").add("team", s.team());
            case OpenDemo o -> type("openDemo").add("seed", o.seed());
            case SkipToLaunch k -> type("skipToLaunch");
            case RestartDemo r -> type("restartDemo");
            case Pause p -> type("pause");
            case Resume r -> type("resume");
            case Abort a -> type("abort");
            case Validate v -> type("validate");
            case Penalty p -> type("penalty").add("ms", p.ms()).add("reason", p.reason());
        }).build();
    }

    /** L'événement d'une ligne, ou null pour l'en-tête, un {@code log} ou un {@code result}. */
    static GameEvent lire(JsonObject l) {
        return switch (l.getString("type")) {
            case "join" -> new Join(l.getString("seat"));
            case "ready" -> new Ready(l.getString("seat"), l.getString("name"));
            case "action" -> new Action(l.getString("seat"), l.getString("module"), l.getJsonObject("payload"), l.getJsonNumber("seq").longValue());
            case "setup" -> new Setup(l.getString("team"));
            case "openDemo" -> new OpenDemo(l.getJsonNumber("seed").longValue());
            case "skipToLaunch" -> new SkipToLaunch();
            case "restartDemo" -> new RestartDemo();
            case "pause" -> new Pause();
            case "resume" -> new Resume();
            case "abort" -> new Abort();
            case "validate" -> new Validate();
            case "penalty" -> new Penalty(l.getInt("ms"), l.getString("reason"));
            default -> null;
        };
    }

    private static JsonObjectBuilder type(String type) {
        return Json.createObjectBuilder().add("type", type);
    }

    // ---------- relecture ----------

    /**
     * Rejoue un journal avec le moteur, depuis le démarrage du serveur : rend l'état final et passe chaque message
     * produit à {@code sortie} (sans les jetons, que le moteur n'a pas). Une exception du moteur garde l'état, comme
     * en jeu. Une dernière ligne coupée par un arrêt brutal est ignorée.
     */
    public static GameState rejouer(Path fichier, Consumer<Outgoing> sortie) throws IOException {
        List<String> lignes = Files.readAllLines(fichier, UTF_8);
        JsonObject entete = objet(lignes.get(0));
        GameConfig config = new GameConfig(entete.getJsonObject("catalogue"), entete.getJsonObject("etapes"));
        GameState s = GameState.initial();
        long tics = 0;
        for (String texte : lignes.subList(1, lignes.size())) {
            JsonObject l;
            try {
                l = objet(texte);
            } catch (JsonException e) {
                break;
            }
            for (long n = l.getJsonNumber("n").longValue(); tics < n; tics++) s = pas(s, new Tick(), config, sortie);
            GameEvent e = lire(l);
            if (e != null) s = pas(s, e, config, sortie);
        }
        return s;
    }

    private static GameState pas(GameState s, GameEvent e, GameConfig config, Consumer<Outgoing> sortie) {
        StepResult r;
        try {
            r = Engine.step(s, e, config);
        } catch (RuntimeException x) {
            return s;
        }
        r.out().forEach(sortie);
        return r.state();
    }

    private static JsonObject objet(String texte) {
        try (JsonReader r = Json.createReader(new StringReader(texte))) {
            return r.readObject();
        }
    }
}
