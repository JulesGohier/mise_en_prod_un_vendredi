package miseenprod.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonObject;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import miseenprod.web.Banc.Poste;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * Lot L10 : la validation par l'arbitre écrit le résultat dans le fichier des résultats, avant que le moteur efface
 * la partie ; ce fichier survit au redémarrage du serveur (CL-23) ; l'import et l'export demandent le code.
 */
class ValidationTest {

    @TempDir
    Path dir;

    @Test
    void unePartieFinieParLesRobotsSeValideEtSurvitAuRedemarrage() throws IOException {
        JsonObject result;
        String journal;
        try (Banc b = new Banc(dir)) {
            b.graine = 1_234_567L;
            Poste arbitre = b.arbitre();
            result = b.partieDesRobots(arbitre, "Les Robots");
            journal = b.journal.fichier().getFileName().toString();
            assertTrue(result.getBoolean("delivered"));

            // une valeur qui n'est pas un booléen : rien n'est validé
            arbitre.dire("{\"type\":\"validate\",\"unranked\":false,\"calm\":\"oui\"}");
            assertEquals("finished", b.serveur.state().phase());

            // écriture impossible : la partie reste finie, l'arbitre réessaiera
            Path tmp = b.resultats.fichier().resolveSibling("resultats.json.tmp");
            Files.createDirectories(tmp.resolve("bloque"));
            arbitre.dire("{\"type\":\"validate\",\"unranked\":false,\"calm\":true}");
            assertEquals("finished", b.serveur.state().phase());
            assertTrue(b.auJournal("résultat non enregistré"));
            assertTrue(b.resultats.tous().isEmpty());
            Files.delete(tmp.resolve("bloque"));
            Files.delete(tmp);

            arbitre.dire("{\"type\":\"validate\",\"unranked\":false,\"calm\":true}");
            assertEquals("lobby", b.serveur.state().phase(), "validé : place à l'équipe suivante");
            assertNull(b.serveur.state().team());
        }

        try (Banc b = new Banc(dir)) { // le serveur redémarre sur les mêmes dossiers
            JsonArray export = b.serveur.exporter(Banc.CODE);
            assertEquals(1, export.size(), "CL-23 : le résultat validé est relu");
            JsonObject v = export.getJsonObject(0);
            assertEquals("Les Robots", v.getString("team"));
            assertEquals(Json.createObjectBuilder().add("A", "Robot A").add("B", "Robot B").add("C", "Robot C").build(), v.getJsonObject("names"));
            assertEquals(1_234_567L, v.getJsonNumber("seed").longValue(), "la graine, pour rejouer la partie");
            assertEquals(journal, v.getString("journal"), "CL-35 : le journal de la partie");
            assertEquals("poste-test", v.getString("poste"));
            assertFalse(v.getBoolean("unranked"));
            assertTrue(v.getBoolean("calm"), "CL-34 : noté au classement");
            assertEquals(result, v.getJsonObject("result"));

            JsonObject vu = b.serveur.classement().getJsonObject(0);
            assertEquals(1, vu.getInt("rank"), "il apparaît au classement");
            assertEquals("Les Robots", vu.getString("team"));
            assertFalse(vu.containsKey("names"));
            assertFalse(vu.containsKey("seed"));
        }
    }

    @Test
    void unePartieAbandonneeNeLaissePasDeResultat() throws IOException {
        try (Banc b = new Banc(dir)) {
            for (String seat : new String[] {"A", "B", "C"}) b.joueur(seat, null).dire("{\"type\":\"ready\",\"name\":\"" + seat + "\"}");
            Poste arbitre = b.arbitre();
            arbitre.dire("{\"type\":\"setup\",\"team\":\"Les Pressés\"}");
            arbitre.dire(Banc.cmd("openDemo"));
            assertEquals("demo-free", b.serveur.state().phase());
            arbitre.dire(Banc.cmd("abort"));
            assertEquals("lobby", b.serveur.state().phase());
            assertEquals("Les Pressés", b.serveur.state().team(), "l'équipe rejoue (CL-36)");
            arbitre.dire(Banc.cmd("validate")); // à l'accueil : « Nouvelle équipe », toujours sans résultat
            assertEquals("lobby", b.serveur.state().phase());
            assertEquals(null, b.serveur.state().team(), "nouvelle équipe : l'équipe et les prénoms s'effacent");
            assertTrue(b.resultats.tous().isEmpty());
            assertFalse(Files.exists(b.resultats.fichier()));
        }
    }

    @Test
    void importEtExportDemandentLeCode() throws IOException {
        JsonArray fichier;
        try (Banc autre = new Banc(dir.resolve("p2"), "p2")) { // un autre poste valide une partie
            Poste arbitre = autre.arbitre();
            autre.partieDesRobots(arbitre, "Les Mardis");
            arbitre.dire(Banc.cmd("validate"));
            fichier = autre.serveur.exporter(Banc.CODE);
        }
        try (Banc b = new Banc(dir.resolve("p1"))) {
            assertNull(b.serveur.importer("000000", fichier), "code faux");
            assertNull(b.serveur.importer(Banc.CODE, fichier), "plus d'essai pendant refereeRetryMs, même avec le bon code");
            assertNull(b.serveur.exporter(Banc.CODE));
            b.maintenant += Banc.REGLAGES.getInt("refereeRetryMs");
            assertEquals(Json.createObjectBuilder().add("added", 1).add("known", 0).build(), b.serveur.importer(Banc.CODE, fichier));
            assertEquals(Json.createObjectBuilder().add("added", 0).add("known", 1).build(), b.serveur.importer(Banc.CODE, fichier));
            assertEquals("p2", b.serveur.classement().getJsonObject(0).getString("poste"));
            assertEquals(1, b.serveur.exporter(Banc.CODE).size());
        }
    }
}
