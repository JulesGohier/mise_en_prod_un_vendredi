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
import java.util.List;
import miseenprod.engine.GameConfig;
import miseenprod.results.Journal;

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
    final Serveur serveur;

    Banc(Path dossier) throws IOException {
        journal = Journal.ouvrir(dossier);
        serveur = new Serveur(CONFIG, REGLAGES, CODE, journal, () -> maintenant, () -> graine);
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
