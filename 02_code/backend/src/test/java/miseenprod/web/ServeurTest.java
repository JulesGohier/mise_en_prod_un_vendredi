package miseenprod.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import miseenprod.engine.Engine;
import miseenprod.engine.GameEvent;
import miseenprod.results.Journal;
import miseenprod.web.Banc.Poste;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Le serveur (lot L7) : cas limites techniques de REGLES.md § 5 (CL-20 à CL-24, CL-26), battement de cœur, envois. */
class ServeurTest {

    @TempDir
    Path dir;

    private Banc b;
    private Poste A, B, C, arbitre;

    @BeforeEach
    void banc() throws IOException {
        b = new Banc(dir);
    }

    @AfterEach
    void fermer() throws IOException {
        b.close();
    }

    /** Trois joueurs prêts et l'arbitre ; la démo ouverte si {@code ouvrir}. */
    private void equipe(boolean ouvrir) {
        A = b.joueur("A", null);
        B = b.joueur("B", null);
        C = b.joueur("C", null);
        A.dire(ready("Lya"));
        B.dire(ready("Jules"));
        C.dire(ready("Sam"));
        arbitre = b.arbitre();
        if (ouvrir) arbitre.dire(Banc.cmd("openDemo"));
        assertEquals(ouvrir ? "demo-free" : "lobby", phase());
    }

    private String phase() {
        return b.serveur.state().phase();
    }

    // ---------- CL-20 ----------

    @Test
    void cl20_unRafraichissementRetrouveLaPlaceEtLePanneau() {
        equipe(true);
        String jeton = A.jeton();
        assertNotNull(jeton);
        List<String> panneau = ids(A.dernier("panel"));
        A.couper();
        Poste revenu = b.joueur("A", jeton);
        JsonObject snap = revenu.dernier("snapshot");
        assertEquals(jeton, snap.getString("token"));
        assertEquals("A", snap.getString("seat"));
        assertEquals("Lya", snap.getString("name"));
        assertEquals("demo-free", snap.getJsonObject("stage").getString("phase"));
        assertEquals(panneau, ids(snap.getJsonObject("panel")));
        assertNull(revenu.ferme);
        // revenu en moins de 2 s : pas de pause
        b.tic(30, revenu, B, C);
        assertEquals("demo-free", phase());
    }

    // ---------- CL-21 ----------

    @Test
    void cl21_unPosteMuetPlusDe2sMetLaPartieEnPauseEtSeulLArbitreLaReprend() {
        equipe(true);
        b.tic(20, A, B, C); // A parle pour la dernière fois à 2 s
        b.tic(20, B, C); // 2 s de silence tout juste : pas encore
        assertEquals("demo-free", phase());
        b.tic(1, B, C);
        assertEquals("paused", phase());
        assertEquals("paused", B.dernier("stage").getString("phase"));
        assertFalse(place(arbitre.dernier("overview"), "A").getBoolean("connected"));
        assertTrue(b.auJournal("place A silencieuse"));
        // A revient : la pause reste
        b.tic(30, A, B, C);
        assertEquals("paused", phase());
        assertTrue(place(arbitre.dernier("overview"), "A").getBoolean("connected"));
        arbitre.dire(Banc.cmd("resume"));
        assertEquals("countdown", phase());
    }

    @Test
    void leServeurEnvoieUnPingChaqueSecondeAToutesLesConnexions() {
        equipe(false);
        Poste anonyme = b.connecter();
        b.tic(30, A, B, C);
        for (Poste p : List.of(A, B, C, arbitre, anonyme)) assertEquals(3, p.recus("ping").size());
        assertEquals(3, A.recus("pong").size(), "un ping reçu, un pong renvoyé");
    }

    // ---------- CL-22 ----------

    @Test
    void cl22_lePcDeSecoursEstAccepteParLArbitre() {
        equipe(true);
        String ancien = B.jeton();
        List<String> panneau = ids(B.dernier("panel"));
        Poste secours = b.joueur("B", null);
        assertTrue(place(arbitre.dernier("overview"), "B").getBoolean("waiting"));
        secours.dire(ready("Intrus"));
        secours.dire(action(panneau.get(0), "{\"pressed\":true}", 1));
        b.tic(10, A, B, C);
        assertEquals(List.of("waiting"), secours.jeu().stream().map(m -> m.getString("type")).toList(),
                "rien du jeu tant que l'arbitre n'a pas accepté, seulement l'attente");
        assertEquals(1, secours.recus("ping").size());
        assertNull(B.ferme);

        arbitre.dire("{\"type\":\"admit\",\"seat\":\"B\"}");
        JsonObject snap = secours.dernier("snapshot");
        assertNotEquals(ancien, snap.getString("token"));
        assertEquals("Jules", snap.getString("name"));
        assertEquals(panneau, ids(snap.getJsonObject("panel")));
        assertEquals(4001, B.ferme);
        assertFalse(place(arbitre.dernier("overview"), "B").getBoolean("waiting"));
        // l'ancien jeton n'ouvre plus la place : il attend à son tour
        Poste revenant = b.joueur("B", ancien);
        assertNull(revenant.dernier("snapshot"));
        assertTrue(place(arbitre.dernier("overview"), "B").getBoolean("waiting"));
    }

    // ---------- CL-23 ----------

    @Test
    void cl23_unServeurRelanceRepartALAccueilEtGardeLeJournalDeLaPartie() throws IOException {
        equipe(true);
        String jeton = A.jeton();
        try (Banc relance = new Banc(dir)) {
            Poste revenu = relance.joueur("A", jeton);
            JsonObject snap = revenu.dernier("snapshot");
            assertEquals("lobby", snap.getJsonObject("stage").getString("phase"));
            assertEquals(JsonValue.NULL, snap.get("name"));
            assertNotEquals(jeton, snap.getString("token"));
            assertNull(revenu.ferme);
            try (Stream<Path> fichiers = Files.list(dir)) {
                assertEquals(2, fichiers.filter(f -> f.toString().endsWith(".jsonl")).count(), "un journal par démarrage");
            }
        }
        // la partie interrompue se rejoue depuis son journal, graine comprise
        assertEquals(b.graine, Journal.rejouer(b.journal.fichier(), o -> {}).seed());
        assertEquals("demo-free", Journal.rejouer(b.journal.fichier(), o -> {}).phase());
    }

    // ---------- CL-24 ----------

    @Test
    void cl24_aLAccueilLeDernierOngletRemplaceLAutre() {
        Poste premier = b.joueur("A", null);
        Poste second = b.joueur("A", null);
        assertEquals(4001, premier.ferme);
        assertNotNull(second.dernier("snapshot"));
        assertNotEquals(premier.jeton(), second.jeton());
        premier.dire(Banc.PING);
        assertNull(premier.dernier("pong"), "une connexion remplacée n'est plus écoutée");
    }

    @Test
    void cl24_enCoursDePartieLeDeuxiemeOngletAttendLArbitre() {
        equipe(true);
        Poste deux = b.joueur("A", null), trois = b.joueur("A", "faux-jeton");
        assertNull(deux.dernier("snapshot"));
        assertNull(trois.dernier("snapshot"));
        assertNotNull(deux.dernier("waiting"), "l'onglet sait qu'il attend");
        assertNotNull(trois.dernier("waiting"));
        assertNull(A.ferme, "le premier onglet joue toujours");
        assertTrue(place(arbitre.dernier("overview"), "A").getBoolean("connected"));
        assertTrue(place(arbitre.dernier("overview"), "A").getBoolean("waiting"));
        arbitre.dire("{\"type\":\"admit\",\"seat\":\"A\"}");
        assertNotNull(trois.dernier("snapshot"), "le dernier connecté prend la place");
        assertEquals(4001, A.ferme);
        assertEquals(4001, deux.ferme);
    }

    // ---------- CL-26 ----------

    @Test
    void cl26_lesMessagesFabriquesSontRejetes() {
        equipe(true);
        String chezA = ids(A.dernier("panel")).get(0), chezB = ids(B.dernier("panel")).get(0);
        int lignes = b.lignes().size();
        A.recus.clear();
        B.recus.clear();

        Poste anonyme = b.connecter();
        for (String faux : List.of("pas du json", "[1,2]", "42", "{}", "{\"type\":3}", "{\"type\":\"inconnu\"}",
                action(chezA, "{}", 1), Banc.cmd("abort"), Banc.cmd("pause"), "{\"type\":\"admit\",\"seat\":\"A\"}"))
            anonyme.dire(faux);
        assertEquals(List.of(), anonyme.recus);
        assertNull(anonyme.ferme);

        for (String faux : List.of(
                "{\"type\":\"action\",\"module\":\"" + chezA + "\",\"payload\":\"x\",\"seq\":1}",
                "{\"type\":\"action\",\"module\":7,\"payload\":{},\"seq\":1}",
                "{\"type\":\"action\",\"module\":\"" + chezA + "\",\"payload\":{},\"seq\":\"1\"}",
                "{\"type\":\"action\",\"module\":\"" + chezA + "\",\"payload\":{},\"seq\":1.5}",
                "{\"type\":\"action\",\"module\":\"" + chezA + "\",\"seq\":1}",
                "{\"type\":\"ready\",\"name\":null}",
                Banc.cmd("abort"), "{\"type\":\"penalty\",\"ms\":15000,\"reason\":\"x\"}", // commandes d'arbitre
                "{\"type\":\"join\",\"seat\":\"B\",\"token\":null}", // une place prise ne se change pas
                "{\"type\":\"referee\",\"code\":\"" + Banc.CODE + "\"}")) // un joueur ne devient pas arbitre
            A.dire(faux);
        assertEquals(lignes, b.lignes().size(), "rien n'est parvenu au moteur");
        assertEquals("demo-free", phase());
        assertEquals(List.of(), A.jeu());

        // un module d'un autre panneau : la forme est bonne, le moteur l'ignore et personne ne reçoit rien
        A.dire(action(chezB, "{\"pressed\":true}", 2));
        assertEquals(List.of(), A.jeu());
        assertEquals(List.of(), B.jeu());

        // place inconnue, message trop gros
        assertEquals(4002, b.joueur("D", null).ferme);
        A.dire("{\"type\":\"ping\",\"x\":\"" + "x".repeat(Banc.REGLAGES.getInt("maxMessageBytes")) + "\"}");
        assertNull(A.dernier("pong"));
    }

    @Test
    void cl26_laFrequenceDesMessagesEstLimitee() {
        int max = Banc.REGLAGES.getJsonObject("rate").getInt("messages");
        Poste p = b.connecter();
        for (int i = 0; i < 3 * max; i++) p.dire(Banc.PING);
        assertEquals(max, p.recus("pong").size());
        b.maintenant += Banc.REGLAGES.getJsonObject("rate").getInt("windowMs");
        p.dire(Banc.PING);
        assertEquals(max + 1, p.recus("pong").size());
    }

    @Test
    void cl26_lArbitreDoitDonnerSonCode() {
        equipe(false);
        Poste faux = b.connecter();
        faux.dire("{\"type\":\"referee\",\"code\":\"000000\"}");
        assertEquals(4003, faux.ferme);
        assertTrue(b.auJournal("code arbitre refusé"));
        // dans la seconde qui suit, plus d'essai, même avec le bon code
        assertEquals(4003, b.arbitre().ferme);
        b.maintenant += Banc.REGLAGES.getInt("refereeRetryMs");
        Poste bon = b.arbitre();
        assertNull(bon.ferme);
        assertNotNull(bon.dernier("overview"));
        // seul un arbitre ouvre la démo
        Poste anonyme = b.connecter();
        anonyme.dire(Banc.cmd("openDemo"));
        assertEquals("lobby", phase());
        bon.dire(Banc.cmd("openDemo"));
        assertEquals("demo-free", phase());
    }

    // ---------- moteur, journal ----------

    @Test
    void uneErreurDuMoteurGardeLAncienEtatEtSEcritAuJournal() {
        Poste a = b.joueur("A", null);
        b.serveur.pas = (s, e, c) -> {
            if (e instanceof GameEvent.Ready) throw new IllegalStateException("bug de test");
            return Engine.step(s, e, c);
        };
        a.recus.clear();
        a.dire(ready("Lya"));
        assertEquals(List.of(), a.jeu());
        assertTrue(b.serveur.state().names().isEmpty());
        assertTrue(b.auJournal("bug de test"));
        b.tic(10, a); // l'horloge continue
        b.serveur.pas = Engine::step;
        a.dire(ready("Lya"));
        assertEquals("Lya", a.dernier("snapshot").getString("name"));
    }

    @Test
    void leJournalGardeLaGraineEtChaqueEvenementAvecSonTic() throws IOException {
        equipe(true);
        b.tic(7, A, B, C);
        arbitre.dire(Banc.cmd("skipToLaunch"));
        List<JsonObject> lignes = b.lignes();
        assertEquals("journal", lignes.get(0).getString("type"));
        assertTrue(lignes.stream().anyMatch(l -> l.getString("type").equals("openDemo") && l.getJsonNumber("seed").longValue() == b.graine));
        JsonObject saut = lignes.stream().filter(l -> l.getString("type").equals("skipToLaunch")).findFirst().orElseThrow();
        assertEquals(7, saut.getInt("n"));
        assertEquals(phase(), Journal.rejouer(b.journal.fichier(), o -> {}).phase());
    }

    // ---------- envois en file ----------

    @Test
    void lesEnvoisPartentUnParUnDansLOrdre() {
        List<String> partis = new ArrayList<>();
        List<Runnable> finis = new ArrayList<>();
        Envois e = new Envois((t, fini) -> {
            partis.add(t);
            finis.add(fini);
        }, 10, () -> fail("pas plein"));
        e.ajouter("1");
        e.ajouter("2");
        e.ajouter("3");
        assertEquals(List.of("1"), partis, "un seul envoi à la fois");
        finis.get(0).run();
        assertEquals(List.of("1", "2"), partis);
        finis.get(1).run();
        finis.get(2).run();
        e.ajouter("4");
        assertEquals(List.of("1", "2", "3", "4"), partis);
    }

    @Test
    void unPosteLentNeBloquePasLaPartie() {
        int max = Banc.REGLAGES.getInt("sendQueueMax");
        int[] coupe = {0};
        Envois e = new Envois((t, fini) -> {}, max, () -> coupe[0]++); // le poste n'avale plus rien
        for (int i = 0; i < 3 * max; i++) e.ajouter("m" + i); // chaque ajout rend la main tout de suite
        assertEquals(1, coupe[0], "coupé une fois, la file pleine");
    }

    // ---------- outils ----------

    private static String ready(String name) {
        return "{\"type\":\"ready\",\"name\":\"" + name + "\"}";
    }

    static String action(String module, String payload, long seq) {
        return "{\"type\":\"action\",\"module\":\"" + module + "\",\"payload\":" + payload + ",\"seq\":" + seq + "}";
    }

    static List<String> ids(JsonObject panel) {
        return panel.getJsonArray("modules").stream().map(m -> m.asJsonObject().getString("id")).toList();
    }

    private static JsonObject place(JsonObject overview, String seat) {
        return overview.getJsonArray("seats").stream().map(JsonValue::asJsonObject)
                .filter(s -> s.getString("seat").equals(seat)).findFirst().orElseThrow();
    }
}
