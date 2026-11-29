package miseenprod.web;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.servlet.ServletContextEvent;
import jakarta.servlet.ServletContextListener;
import jakarta.servlet.annotation.WebListener;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
import java.util.logging.Level;
import java.util.logging.Logger;
import miseenprod.engine.GameConfig;
import miseenprod.results.Journal;
import miseenprod.results.Resultats;

/**
 * Démarrage du WAR : lit les réglages de {@code config/} (copiés dans le WAR par Maven), ouvre le journal, crée le
 * {@link Serveur} et sa file. La file est un seul fil : il reçoit les messages des connexions et le tic de l'horloge,
 * toutes les {@code tickMs}, et les traite un par un (CL-11).
 *
 * <p>Variables d'environnement : {@code MISEENPROD_CODE_ARBITRE} (sinon 6 chiffres tirés au démarrage, écrits sur la
 * console), {@code MISEENPROD_JOURNAL} (dossier du journal, {@code journal/} par défaut, à côté du serveur),
 * {@code MISEENPROD_RESULTATS} (dossier de {@code resultats.json}, {@code resultats/} par défaut) et
 * {@code MISEENPROD_POSTE} (nom du poste dans chaque résultat, le nom de la machine par défaut).
 */
@WebListener
public class Demarrage implements ServletContextListener {

    private static final Logger LOG = Logger.getLogger(Demarrage.class.getName());

    private static volatile Serveur serveur;
    private static volatile ScheduledExecutorService file;
    private static volatile JsonObject reglages;
    private static volatile String poste;
    private Journal journal;

    @Override
    public void contextInitialized(ServletContextEvent event) {
        try {
            GameConfig config = new GameConfig(lire("catalogue.json"), lire("etapes.json"));
            reglages = lire("serveur.json");
            SecureRandom hasard = new SecureRandom();
            String code = System.getenv("MISEENPROD_CODE_ARBITRE");
            if (code == null || code.isBlank()) code = String.format("%06d", hasard.nextInt(1_000_000));
            // CL-23 : les résultats validés sont relus ; un fichier illisible arrête le démarrage plutôt que d'être écrasé
            Resultats resultats = Resultats.ouvrir(Path.of(env("MISEENPROD_RESULTATS", "resultats")));
            poste = env("MISEENPROD_POSTE", nomDeLaMachine());
            journal = Journal.ouvrir(Path.of(env("MISEENPROD_JOURNAL", "journal")));
            serveur = new Serveur(config, reglages, code.strip(), journal, resultats, poste, () -> System.nanoTime() / 1_000_000, hasard::nextLong);
            file = Executors.newSingleThreadScheduledExecutor(r -> {
                Thread t = new Thread(r, "partie");
                t.setDaemon(true);
                return t;
            });
            int tickMs = config.etapes().getJsonObject("timings").getInt("tickMs");
            Serveur s = serveur;
            // une exception arrêterait l'horloge : garde() la rattrape
            file.scheduleAtFixedRate(() -> garde(s::tic), tickMs, tickMs, TimeUnit.MILLISECONDS);
            LOG.info("Mise en prod un vendredi : code arbitre " + code.strip() + " ; poste " + poste + " ; journal "
                    + journal.fichier().toAbsolutePath() + " ; résultats " + resultats.fichier().toAbsolutePath());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public void contextDestroyed(ServletContextEvent event) {
        if (file != null) file.shutdownNow();
        try {
            if (journal != null) journal.close();
        } catch (IOException e) {
            LOG.log(Level.WARNING, "journal", e);
        }
    }

    /** Passe une tâche à la file de la partie, derrière les messages et les tics déjà reçus. */
    static void dans(Consumer<Serveur> tache) {
        Serveur s = serveur;
        file.execute(() -> garde(() -> tache.accept(s)));
    }

    /** Une tâche pour la servlet /resultats : faite dans la file de la partie, comme une validation (L10). */
    interface Tache<T> {
        T faire(Serveur s) throws IOException;
    }

    /** Passe la tâche à la file de la partie et attend sa réponse ; ses exceptions remontent telles quelles. */
    static <T> T demander(Tache<T> tache) throws IOException {
        Serveur s = serveur;
        try {
            return file.submit(() -> tache.faire(s)).get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException(e);
        } catch (ExecutionException e) {
            if (e.getCause() instanceof IOException io) throw io;
            if (e.getCause() instanceof RuntimeException r) throw r;
            throw new IOException(e.getCause());
        }
    }

    static int reglage(String cle) {
        return reglages.getInt(cle);
    }

    static String poste() {
        return poste;
    }

    private static String env(String nom, String sinon) {
        String v = System.getenv(nom);
        return v == null || v.isBlank() ? sinon : v.strip();
    }

    private static String nomDeLaMachine() {
        try {
            return InetAddress.getLocalHost().getHostName();
        } catch (IOException e) {
            return "poste";
        }
    }

    private static void garde(Runnable r) {
        try {
            r.run();
        } catch (RuntimeException e) {
            LOG.log(Level.SEVERE, "file de la partie", e);
        }
    }

    private static JsonObject lire(String nom) throws IOException {
        try (InputStream in = Demarrage.class.getResourceAsStream("/config/" + nom)) {
            if (in == null) throw new FileNotFoundException("config/" + nom + " absent du WAR");
            try (JsonReader r = Json.createReader(in)) {
                return r.readObject();
            }
        }
    }
}
