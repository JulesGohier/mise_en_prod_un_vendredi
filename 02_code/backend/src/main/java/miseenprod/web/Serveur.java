package miseenprod.web;

import static java.nio.charset.StandardCharsets.UTF_8;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonArrayBuilder;
import jakarta.json.JsonException;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.json.JsonString;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.io.StringReader;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.LongSupplier;
import miseenprod.engine.Draw;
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
import miseenprod.results.Journal;
import miseenprod.results.Resultats;

/**
 * Le serveur de la partie (lot L7, REGLES.md § 9) : places et jetons, arbitre, filtrage des messages (CL-26), limite
 * de fréquence, battement de cœur (CL-21), horloge et journal. Il ne voit le réseau que par {@link Lien} : les tests
 * le pilotent sans conteneur.
 *
 * <p>Toutes ses méthodes tournent sur un seul fil, la file de la partie ({@link Demarrage#dans}) : messages et tics y
 * passent un par un (CL-11). Rien ici n'est partagé entre fils.
 */
public final class Serveur {

    /** Une connexion WebSocket vue du serveur : {@code envoyer} ne bloque jamais (file d'envoi, {@link Envois}). */
    public interface Lien {
        void envoyer(String texte);

        void fermer(int code, String raison);
    }

    /** Ce que le serveur sait d'une connexion : rien tant qu'elle n'a envoyé ni {@code join} ni {@code referee}. */
    public static final class Connexion {
        final Lien lien;
        /** La place tenue, ou demandée en attendant l'arbitre (CL-22, CL-24). */
        String seat, attend;
        boolean arbitre, fermee;
        /** Limite de fréquence : début de la fenêtre et messages reçus depuis. */
        long fenetre;
        int compte;

        public Connexion(Lien lien) {
            this.lien = lien;
        }
    }

    private static final class Place {
        String jeton;
        Connexion conn;
        /** Dernier message reçu de la connexion qui tient la place (horloge du serveur, en ms). */
        long entendu;
        final List<Connexion> attente = new ArrayList<>();
    }

    /** {@link Engine#step}, remplaçable dans les tests pour simuler un bug du moteur. */
    interface Pas {
        StepResult step(GameState state, GameEvent event, GameConfig config);
    }

    static final String AUTRE_ONGLET = "Cette place a été ouverte dans un autre onglet.";
    private static final String PING = "{\"type\":\"ping\"}", PONG = "{\"type\":\"pong\"}";
    /** À l'onglet mis en attente de l'arbitre : son écran affiche « En attente de l'arbitre » (lot L5). */
    private static final String ATTENTE = "{\"type\":\"waiting\"}";
    /** Phases où un poste muet ne met pas la partie en pause. */
    private static final Set<String> HORS_JEU = Set.of("lobby", "paused", "finished");

    private final GameConfig config;
    private final Journal journal;
    private final Resultats resultats;
    private final String poste;
    private final byte[] code;
    private final LongSupplier horloge, graines;
    private final int tickMs, pingMs, pauseAfterMs, maxMessages, fenetreMs, maxCaracteres, reessaiMs;
    private final Map<String, Place> places = new TreeMap<>();
    private final Set<Connexion> connexions = new LinkedHashSet<>(), arbitres = new LinkedHashSet<>();
    private GameState state = GameState.initial();
    /** Tics remis au moteur depuis le démarrage : place chaque événement du journal entre deux tics. */
    private long tics;
    /** Après un code d'arbitre faux, plus d'essai avant ce moment. */
    private long bloqueJusqua = Long.MIN_VALUE;
    Pas pas = Engine::step;

    /**
     * @param reglages {@code config/serveur.json}
     * @param code      le code de la page arbitre, et de l'import et de l'export des résultats
     * @param resultats les résultats validés de ce poste (L10)
     * @param poste     le nom de ce poste, écrit dans chaque résultat
     * @param horloge   le temps du serveur, en ms (battement de cœur, limite de fréquence)
     * @param graines   la graine de chaque {@code OpenDemo}
     */
    public Serveur(GameConfig config, JsonObject reglages, String code, Journal journal, Resultats resultats, String poste,
            LongSupplier horloge, LongSupplier graines) {
        this.config = config;
        this.journal = journal;
        this.resultats = resultats;
        this.poste = poste;
        this.code = code.getBytes(UTF_8);
        this.horloge = horloge;
        this.graines = graines;
        JsonObject t = config.etapes().getJsonObject("timings");
        tickMs = t.getInt("tickMs");
        pingMs = t.getInt("pingMs");
        pauseAfterMs = t.getInt("pauseAfterMs");
        maxMessages = reglages.getJsonObject("rate").getInt("messages");
        fenetreMs = reglages.getJsonObject("rate").getInt("windowMs");
        maxCaracteres = reglages.getInt("maxMessageBytes");
        reessaiMs = reglages.getInt("refereeRetryMs");
        for (String s : Draw.SEATS) places.put(s, new Place());
        journal.ecrire(Journal.entete(config));
    }

    GameState state() {
        return state;
    }

    // ---------- connexions ----------

    public void ouvrir(Connexion c) {
        c.fenetre = horloge.getAsLong();
        connexions.add(c);
    }

    /** La connexion est fermée (par le navigateur, le réseau, ou nous). */
    public void fermer(Connexion c) {
        if (!connexions.remove(c)) return;
        c.fermee = true;
        arbitres.remove(c);
        if (c.attend != null) places.get(c.attend).attente.remove(c);
        if (c.seat != null && places.get(c.seat).conn == c) {
            places.get(c.seat).conn = null;
            log("place " + c.seat + " déconnectée");
        }
        vue();
    }

    /** Fermée de notre côté : elle ne compte plus, même avant que le conteneur le confirme. */
    private void renvoyer(Connexion c, int code, String raison) {
        fermer(c);
        c.lien.fermer(code, raison);
    }

    public void recevoir(Connexion c, String texte) {
        if (c.fermee) return;
        long now = horloge.getAsLong();
        Place p = c.seat == null ? null : places.get(c.seat);
        boolean joueur = p != null && p.conn == c;
        if (joueur) p.entendu = now; // tout message compte comme signe de vie (convention de L5)
        if (now - c.fenetre >= fenetreMs) {
            c.fenetre = now;
            c.compte = 0;
        }
        // CL-26 : trop de messages, ou trop gros (caractères : les messages du jeu sont presque tout en ASCII)
        if (++c.compte > maxMessages || texte.length() > maxCaracteres) return;
        JsonObject m;
        try (JsonReader r = Json.createReader(new StringReader(texte))) {
            m = r.readObject();
        } catch (JsonException e) {
            return;
        }
        String type = texte(m, "type");
        if (type == null) return;
        boolean libre = c.seat == null && c.attend == null && !c.arbitre;
        switch (type) {
            case "ping" -> c.lien.envoyer(PONG);
            case "pong" -> {}
            case "join" -> {
                if (libre) rejoindre(c, texte(m, "seat"), texte(m, "token"));
            }
            case "referee" -> {
                if (libre) arbitre(c, texte(m, "code"));
            }
            case "ready" -> {
                String name = texte(m, "name");
                if (joueur && name != null) pas(new Ready(c.seat, name));
            }
            case "action" -> {
                // la place vient de la connexion ; le moteur vérifie le module, la valeur et le moment (CL-26)
                String module = texte(m, "module");
                if (joueur && module != null && m.get("payload") instanceof JsonObject payload
                        && m.get("seq") instanceof JsonNumber seq && seq.isIntegral())
                    pas(new Action(c.seat, module, payload, seq.longValue()));
            }
            default -> {
                if (c.arbitre) arbitrer(type, m);
            }
        }
    }

    private void rejoindre(Connexion c, String seat, String jeton) {
        Place p = seat == null ? null : places.get(seat);
        if (p == null) {
            renvoyer(c, 4002, "Place inconnue");
            return;
        }
        if (p.jeton == null || p.jeton.equals(jeton)) prendre(c, seat, p.jeton == null); // CL-20
        else if (state.phase().equals("lobby")) prendre(c, seat, true); // CL-24 : à l'accueil, le dernier remplace l'autre
        else { // CL-22, CL-24 : en cours de partie, l'arbitre décide
            c.attend = seat;
            p.attente.add(c);
            c.lien.envoyer(ATTENTE);
            log("place " + seat + " demandée par un nouvel onglet : en attente de l'arbitre");
            vue();
        }
    }

    private void prendre(Connexion c, String seat, boolean nouveauJeton) {
        Place p = places.get(seat);
        if (nouveauJeton) p.jeton = UUID.randomUUID().toString();
        if (p.conn != null && p.conn != c) renvoyer(p.conn, 4001, AUTRE_ONGLET);
        c.attend = null;
        c.seat = seat;
        p.conn = c;
        p.entendu = horloge.getAsLong();
        log("place " + seat + " connectée");
        pas(new Join(seat));
    }

    /** L'arbitre accepte le dernier onglet qui attend cette place ; les autres sont fermés. */
    private void admettre(String seat) {
        Place p = places.get(seat);
        if (p == null || p.attente.isEmpty()) return;
        Connexion c = p.attente.removeLast();
        for (Connexion autre : List.copyOf(p.attente)) renvoyer(autre, 4001, AUTRE_ONGLET);
        prendre(c, seat, true);
    }

    /** Page arbitre, import et export des résultats : une seule tentative par {@code refereeRetryMs} pour tout le serveur. */
    private boolean bonCode(String essai) {
        long now = horloge.getAsLong();
        if (now < bloqueJusqua) return false;
        if (essai != null && MessageDigest.isEqual(code, essai.getBytes(UTF_8))) return true;
        bloqueJusqua = now + reessaiMs;
        log("code arbitre refusé");
        return false;
    }

    private void arbitre(Connexion c, String essai) {
        if (!bonCode(essai)) {
            renvoyer(c, 4003, "Code arbitre refusé");
            return;
        }
        c.arbitre = true;
        arbitres.add(c);
        log("arbitre connecté");
        c.lien.envoyer(overview().toString());
        if (state.result() != null) c.lien.envoyer(state.result().toString());
    }

    private void arbitrer(String type, JsonObject m) {
        switch (type) {
            case "setup" -> {
                String team = texte(m, "team");
                if (team != null) pas(new Setup(team));
            }
            case "penalty" -> {
                if (m.get("ms") instanceof JsonNumber ms && ms.isIntegral() && ms.longValue() > 0 && ms.longValue() <= Integer.MAX_VALUE) {
                    String reason = texte(m, "reason");
                    pas(new Penalty(ms.intValue(), reason == null ? "" : reason));
                }
            }
            case "openDemo" -> pas(new OpenDemo(graines.getAsLong()));
            case "skipToLaunch" -> pas(new SkipToLaunch());
            case "restartDemo" -> pas(new RestartDemo());
            case "pause" -> pas(new Pause());
            case "resume" -> pas(new Resume());
            case "abort" -> pas(new Abort());
            case "validate" -> {
                if (state.result() == null || enregistrer(m)) pas(new Validate());
            }
            case "admit" -> {
                String seat = texte(m, "seat");
                if (seat != null) admettre(seat);
            }
            default -> {}
        }
    }

    /**
     * Avant que {@code Validate} efface la partie finie : son résultat va dans le fichier des résultats (L10), avec
     * {@code unranked} (CL-30, CL-32) et {@code calm} (CL-34), faux s'ils manquent. Faux sinon : la partie reste finie,
     * l'arbitre réessaiera.
     */
    private boolean enregistrer(JsonObject m) {
        Boolean unranked = booleen(m, "unranked"), calm = booleen(m, "calm");
        if (unranked == null || calm == null) return false;
        JsonObject r = Resultats.valide(state, poste, journal.fichier().getFileName().toString(), unranked, calm);
        try {
            resultats.ajouter(r);
        } catch (IOException | RuntimeException e) {
            log("résultat non enregistré, partie gardée : " + e);
            return false;
        }
        log("résultat " + r.getString("id") + " enregistré");
        return true;
    }

    // ---------- résultats (L10), pour la route /resultats ----------

    /** Le classement public : sans prénoms ni graine. */
    public JsonArray classement() {
        return Json.createArrayBuilder(resultats.classement()).build();
    }

    /** L'export complet de ce poste (résultats importés compris), ou null si le code est refusé. */
    public JsonArray exporter(String essai) {
        return bonCode(essai) ? Json.createArrayBuilder(resultats.tous()).build() : null;
    }

    /**
     * Importe un fichier de résultats d'un autre poste : {@code {added, known}}, ou null si le code est refusé. Un
     * fichier invalide est refusé en entier ({@link IllegalArgumentException}).
     */
    public JsonObject importer(String essai, JsonArray tableau) throws IOException {
        if (!bonCode(essai)) return null;
        int n = resultats.importer(tableau);
        log(n + " résultats importés, " + (tableau.size() - n) + " déjà connus");
        return Json.createObjectBuilder().add("added", n).add("known", tableau.size() - n).build();
    }

    // ---------- horloge ----------

    /** Un tic de {@code tickMs} : le moteur avance, puis le battement de cœur. */
    public void tic() {
        pas(new Tick());
        long now = horloge.getAsLong();
        if (!HORS_JEU.contains(state.phase())) { // CL-21 : un poste muet plus de 2 s met la partie en pause
            List<String> muettes = places.entrySet().stream()
                    .filter(e -> now - e.getValue().entendu > pauseAfterMs).map(Map.Entry::getKey).toList();
            if (!muettes.isEmpty()) {
                log("pause : place " + String.join(", ", muettes) + " silencieuse");
                pas(new Pause());
            }
        }
        if (tics % Math.max(1, pingMs / tickMs) == 0) {
            for (Connexion c : connexions) c.lien.envoyer(PING);
            vue();
        }
    }

    // ---------- moteur ----------

    /** Un pas du moteur : journal d'abord, puis messages ; si le moteur lève une exception, l'ancien état reste. */
    private void pas(GameEvent e) {
        boolean tic = e instanceof Tick;
        if (!tic) journal.ecrire(Journal.evenement(tics, e));
        StepResult r = null;
        try {
            r = pas.step(state, e, config);
        } catch (RuntimeException x) {
            log("erreur du moteur sur " + e.getClass().getSimpleName() + " : " + x);
        }
        if (tic) tics++;
        if (r == null) return;
        boolean fini = !state.phase().equals("finished") && r.state().phase().equals("finished");
        state = r.state();
        for (Outgoing o : r.out()) envoyer(o.seat(), o.message());
        if (fini) {
            JsonObject result = state.result();
            journal.ecrire(Journal.marque(tics, result));
            for (Connexion a : arbitres) a.lien.envoyer(result.toString());
        }
        if (!tic || fini) vue();
    }

    /** À la connexion qui tient la place ; sans elle, rien : le poste aura un snapshot en revenant (CL-20). */
    private void envoyer(String seat, JsonObject m) {
        Place p = places.get(seat);
        if (p == null || p.conn == null) return;
        if (m.getString("type").equals("snapshot")) m = Json.createObjectBuilder(m).add("token", p.jeton).build();
        p.conn.lien.envoyer(m.toString());
    }

    // ---------- arbitre ----------

    private void vue() {
        if (arbitres.isEmpty()) return;
        String v = overview().toString();
        for (Connexion a : arbitres) a.lien.envoyer(v);
    }

    /** L'{@code overview} du moteur, et pour chaque place {@code waiting} : un onglet attend l'arbitre. */
    JsonObject overview() {
        long now = horloge.getAsLong();
        Set<String> connected = new TreeSet<>();
        places.forEach((s, p) -> {
            if (p.conn != null && now - p.entendu <= pauseAfterMs) connected.add(s);
        });
        JsonObject o = state.overview(connected);
        JsonArrayBuilder seats = Json.createArrayBuilder();
        for (JsonValue v : o.getJsonArray("seats")) {
            JsonObject s = v.asJsonObject();
            seats.add(Json.createObjectBuilder(s).add("waiting", !places.get(s.getString("seat")).attente.isEmpty()));
        }
        return Json.createObjectBuilder(o).add("seats", seats).build();
    }

    private void log(String texte) {
        journal.ecrire(Journal.marque(tics, Json.createObjectBuilder().add("type", "log").add("text", texte).build()));
    }

    private static String texte(JsonObject m, String cle) {
        return m.get(cle) instanceof JsonString s ? s.getString() : null;
    }

    /** Faux si la clé manque, null si ce n'est pas un booléen. */
    private static Boolean booleen(JsonObject m, String cle) {
        JsonValue v = m.get(cle);
        if (v == null) return false;
        return switch (v.getValueType()) {
            case TRUE -> true;
            case FALSE -> false;
            default -> null;
        };
    }
}
