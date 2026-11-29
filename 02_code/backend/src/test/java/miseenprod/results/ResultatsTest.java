package miseenprod.results;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonArrayBuilder;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Les résultats validés (L10) : classement de REGLES.md § 4, import sans doublon, relecture au démarrage (CL-23). */
class ResultatsTest {

    @TempDir
    Path dir;

    /** Un résultat validé, de ce poste et de cette équipe. */
    static JsonObject r(String poste, String team, boolean delivered, int finalMs, int errors, int expired, int actions, boolean unranked) {
        JsonObject result = Json.createObjectBuilder().add("type", "result").add("delivered", delivered).add("timeMs", finalMs / 2)
                .add("penaltyMs", finalMs - finalMs / 2).add("finalMs", finalMs).add("errors", errors).add("expired", expired)
                .add("actions", actions).build();
        return Json.createObjectBuilder().add("id", UUID.randomUUID().toString()).add("poste", poste)
                .add("validatedAt", "2026-12-03T20:31:12Z").add("team", team)
                .add("names", Json.createObjectBuilder().add("A", "Lya").add("B", "Jules").add("C", "Sam"))
                .add("seed", 42).add("journal", "2026-12-03T20-15-02.jsonl").add("unranked", unranked).add("calm", false)
                .add("result", result).build();
    }

    static JsonArray tableau(JsonObject... rs) {
        JsonArrayBuilder b = Json.createArrayBuilder();
        for (JsonObject o : rs) b.add(o);
        return b.build();
    }

    private static List<String> equipes(List<JsonObject> classement) {
        return classement.stream().map(o -> o.getString("team")).toList();
    }

    private static List<JsonValue> rangs(List<JsonObject> classement) {
        return classement.stream().map(o -> o.get("rank")).toList();
    }

    @Test
    void classementDeLaSectionQuatre() {
        List<JsonObject> tous = new ArrayList<>(List.of(
                r("p1", "non livré, 120 actions", false, 900_000, 0, 0, 120, false),
                r("p1", "livré 9:00, 3 erreurs", true, 540_000, 3, 9, 146, false),
                r("p2", "hors classement, le plus rapide", true, 300_000, 0, 0, 146, true),
                r("p2", "livré 8:00", true, 480_000, 9, 9, 146, false),
                r("p1", "non livré, 130 actions, 5 erreurs", false, 900_000, 5, 0, 130, false),
                r("p3", "livré 9:00, 3 erreurs, 2 expirés", true, 540_000, 3, 2, 146, false),
                r("p3", "livré 9:00, 1 erreur", true, 540_000, 1, 9, 146, false),
                r("p2", "non livré, 130 actions, 2 erreurs", false, 900_000, 2, 9, 130, false),
                r("p3", "non livré, 130 actions, 2 erreurs bis", false, 700_000, 2, 0, 130, false)));
        List<JsonObject> c = Resultats.classer(tous);
        assertEquals(List.of(
                "livré 8:00", // sites livrés par temps final
                "livré 9:00, 1 erreur", // à égalité : le moins d'erreurs
                "livré 9:00, 3 erreurs, 2 expirés", // puis le moins d'ordres expirés
                "livré 9:00, 3 erreurs",
                "non livré, 130 actions, 2 erreurs", // non livrés ensuite : le plus d'actions, puis le moins d'erreurs
                "non livré, 130 actions, 2 erreurs bis", // ni le temps ni les expirés ne départagent un site non livré
                "non livré, 130 actions, 5 erreurs",
                "non livré, 120 actions",
                "hors classement, le plus rapide"), equipes(c)); // CL-30, CL-32 : après tout le monde
        assertEquals(List.of(Json.createValue(1), Json.createValue(2), Json.createValue(3), Json.createValue(4), Json.createValue(5),
                Json.createValue(5), Json.createValue(7), Json.createValue(8), JsonValue.NULL), rangs(c), "ex aequo : même rang");
    }

    @Test
    void lImportDeDeuxPostesDonneUnSeulClassementSansDoublon() throws IOException {
        Resultats p1 = Resultats.ouvrir(dir.resolve("p1")), p2 = Resultats.ouvrir(dir.resolve("p2")), commun = Resultats.ouvrir(dir.resolve("commun"));
        p1.ajouter(r("p1", "Les Vendredis", true, 500_000, 2, 1, 146, false));
        p1.ajouter(r("p1", "Les Lundis", false, 800_000, 7, 3, 99, false));
        p2.ajouter(r("p2", "Les Mardis", true, 450_000, 0, 0, 146, false));
        JsonArray export1 = Resultats.lire(Files.readString(p1.fichier(), UTF_8)), export2 = Resultats.lire(Files.readString(p2.fichier(), UTF_8));

        assertEquals(2, commun.importer(export1));
        assertEquals(1, commun.importer(export2));
        assertEquals(0, commun.importer(export1), "importé deux fois : compte une fois");
        // un export qui contient déjà des résultats importés n'ajoute rien de plus
        p2.importer(export1);
        assertEquals(0, commun.importer(Resultats.lire(Files.readString(p2.fichier(), UTF_8))));

        assertEquals(List.of("Les Mardis", "Les Vendredis", "Les Lundis"), equipes(commun.classement()));
        assertEquals(List.of("Les Mardis", "Les Vendredis", "Les Lundis"), equipes(Resultats.ouvrir(dir.resolve("commun")).classement()),
                "l'import est gardé au redémarrage");
    }

    @Test
    void unFichierInvalideEstRefuseEnEntier() throws IOException {
        Resultats c = Resultats.ouvrir(dir);
        JsonObject bon = r("p1", "Les Vendredis", true, 500_000, 2, 1, 146, false);
        JsonObject sansTemps = Json.createObjectBuilder(r("p1", "Les Lundis", true, 500_000, 2, 1, 146, false))
                .add("result", Json.createObjectBuilder().add("delivered", true)).build();
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () -> c.importer(tableau(bon, sansTemps)));
        assertTrue(e.getMessage().contains("n° 2"), e.getMessage());
        assertTrue(c.tous().isEmpty(), "rien n'est ajouté");
        assertFalse(Files.exists(c.fichier()), "rien n'est écrit");
        assertThrows(IllegalArgumentException.class, () -> c.importer(Json.createArrayBuilder().add("pas un objet").build()));
    }

    @Test
    void relectureAuDemarrageEtFichierIllisible() throws IOException {
        Resultats a = Resultats.ouvrir(dir);
        JsonObject v = r("p1", "Les Vendredis", true, 500_000, 2, 1, 146, false);
        a.ajouter(v);
        assertEquals(List.of(v), Resultats.ouvrir(dir).tous(), "CL-23 : relu au démarrage");
        assertTrue(Files.readString(a.fichier(), UTF_8).contains("\n"), "lisible à la main : une clé par ligne");

        // retouché à la main avec un BOM : se relit encore
        Files.writeString(a.fichier(), "﻿" + Files.readString(a.fichier(), UTF_8), UTF_8);
        assertEquals(1, Resultats.ouvrir(dir).tous().size());

        // coupé ou abîmé : le serveur refuse de démarrer plutôt que de l'écraser
        Files.writeString(a.fichier(), "[{\"id\":", UTF_8);
        IOException e = assertThrows(IOException.class, () -> Resultats.ouvrir(dir));
        assertTrue(e.getMessage().contains("illisible"), e.getMessage());
        assertEquals("[{\"id\":", Files.readString(a.fichier(), UTF_8), "le fichier est laissé tel quel");
    }

    @Test
    void lePublicNeVoitNiPrenomsNiGraine() throws IOException {
        Resultats a = Resultats.ouvrir(dir);
        a.ajouter(r("p1", "Les Vendredis", true, 500_000, 2, 1, 146, false));
        JsonObject vu = a.classement().getFirst();
        assertFalse(vu.containsKey("names"));
        assertFalse(vu.containsKey("seed"));
        assertEquals(1, vu.getInt("rank"));
        assertTrue(a.tous().getFirst().containsKey("names"), "l'export, lui, garde tout");
    }
}
