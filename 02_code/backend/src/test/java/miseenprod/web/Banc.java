package miseenprod.web;

import static java.nio.charset.StandardCharsets.UTF_8;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.io.StringReader;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import miseenprod.engine.Draw;
import miseenprod.engine.GameConfig;
import miseenprod.engine.GameState;
import miseenprod.engine.Robots;
import miseenprod.results.Journal;
import miseenprod.results.Resultats;

/** Un serveur de test : vraie config, faux postes (ce qu'ils reçoivent), horloge et graine tenues par le test. */
final class Banc implements AutoCloseable {

    static final GameConfig CONFIG = new GameConfig(lire("catalogue.json"), lire("etapes.json"));
    static final JsonObject REGLAGES = lire("serveur.json");
    static final String CODE = "123456";
    static final int TICK = CONFIG.etapes().getJsonObject("timings").getInt("tickMs");
    static final String PING = "{\"type\":\"ping\"}";

    /** Le temps du serveur, en ms : il n'avance qu'avec {@link #tic}, ou à la main. */
    long maintenant = 1_000_000;
    long graine = 42;
    final Journal journal;
    final Resultats resultats;
    final Serveur serveur;

    /** Journal et résultats dans ce dossier : un nouveau banc sur le même dossier est un redémarrage du serveur. */
    Banc(Path dossier) throws IOException {
        this(dossier, "poste-test");
    }

    Banc(Path dossier, String poste) throws IOException {
        journal = Journal.ouvrir(dossier);
        resultats = Resultats.ouvrir(dossier.resolve("resultats"));
        serveur = new Serveur(CONFIG, REGLAGES, CODE, journal, resultats, poste, () -> maintenant, () -> graine);
    }

    /**
     * Trois robots (Robots, L6) jouent une partie entière à travers le serveur, de l'accueil au résultat ; l'arbitre
     * donne le nom de l'équipe et ouvre la démo.
     */
    JsonObject partieDesRobots(Poste arbitre, String equipe) {
        Map<String, Poste> postes = new TreeMap<>();
        for (String seat : Draw.SEATS) {
            Poste p = joueur(seat, null);
            p.dire("{\"type\":\"ready\",\"name\":\"Robot " + seat + "\"}");
            postes.put(seat, p);
        }
        arbitre.dire(Json.createObjectBuilder().add("type", "setup").add("team", equipe).build().toString());
        arbitre.dire(cmd("openDemo"));
        int repetition = CONFIG.etapes().getJsonObject("timings").getInt("repeatIgnoreMs");
        Map<String, Integer> touche = new HashMap<>();
        long seq = 0;
        for (int t = 0; !serveur.state().phase().equals("finished"); t++) {
            if (t > 50_000) throw new AssertionError("bloqué : " + serveur.state().phase() + ", étape " + serveur.state().stage());
            GameState s = serveur.state();
            for (Robots.Geste g : Robots.gestes(s)) {
                Integer avant = touche.get(g.module());
                int now = Robots.maintenant(s);
                if (avant != null && now - avant < repetition) continue;
                touche.put(g.module(), now);
                postes.get(g.seat()).dire(Json.createObjectBuilder().add("type", "action").add("module", g.module())
                        .add("payload", g.payload()).add("seq", ++seq).build().toString());
            }
            tic(1, postes.values().toArray(Poste[]::new));
        }
        return serveur.state().result();
    }

    /** Une fausse connexion : ce qu'elle reçoit, et le code de sa fermeture par le serveur. */
    final class Poste implements Serveur.Lien {
        final List<JsonObject> recus = new ArrayList<>();
        Integer ferme;
        final Serveur.Connexion c = new Serveur.Connexion(this);

        @Override
        public void envoyer(String texte) {
            recus.add(objet(texte));
        }

        @Override
        public void fermer(int code, String raison) {
            ferme = code;
        }

        void dire(String json) {
            serveur.recevoir(c, json);
        }

        List<JsonObject> recus(String type) {
            return recus.stream().filter(m -> m.getString("type").equals(type)).toList();
        }

        JsonObject dernier(String type) {
            List<JsonObject> l = recus(type);
            return l.isEmpty() ? null : l.getLast();
        }

        /** Ce qu'il a reçu, sans le battement de cœur. */
        List<JsonObject> jeu() {
            return recus.stream().filter(m -> !m.getString("type").equals("ping") && !m.getString("type").equals("pong")).toList();
        }

        String jeton() {
            return dernier("snapshot").getString("token");
        }

        /** Le navigateur ferme la connexion (rafraîchissement, onglet fermé, câble). */
        void couper() {
            serveur.fermer(c);
        }
    }

    Poste connecter() {
        Poste p = new Poste();
        serveur.ouvrir(p.c);
        return p;
    }

    Poste joueur(String seat, String jeton) {
        Poste p = connecter();
        p.dire(Json.createObjectBuilder().add("type", "join").add("seat", seat)
                .add("token", jeton == null ? JsonValue.NULL : Json.createValue(jeton)).build().toString());
        return p;
    }

    Poste arbitre() {
        Poste p = connecter();
        p.dire("{\"type\":\"referee\",\"code\":\"" + CODE + "\"}");
        return p;
    }

    /** n tics ; les postes vivants envoient un ping chaque seconde, comme l'écran (L5), les autres se taisent. */
    void tic(int n, Poste... vivants) {
        for (int i = 0; i < n; i++) {
            maintenant += TICK;
            if (maintenant % 1000 == 0) for (Poste v : vivants) v.dire(PING);
            serveur.tic();
        }
    }

    List<JsonObject> lignes() {
        try {
            return Files.readAllLines(journal.fichier(), UTF_8).stream().map(Banc::objet).toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    boolean auJournal(String texte) {
        return lignes().stream().anyMatch(l -> l.getString("type").equals("log") && l.getString("text").contains(texte));
    }

    @Override
    public void close() throws IOException {
        journal.close();
    }

    static String cmd(String type) {
        return "{\"type\":\"" + type + "\"}";
    }

    static JsonObject objet(String texte) {
        try (JsonReader r = Json.createReader(new StringReader(texte))) {
            return r.readObject();
        }
    }

    static JsonObject lire(String nom) {
        try {
            return objet(Files.readString(Path.of("..", "config", nom), UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
