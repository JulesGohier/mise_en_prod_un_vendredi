package miseenprod.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import miseenprod.engine.Draw;
import miseenprod.engine.GameState;
import miseenprod.engine.Robots;
import miseenprod.results.Journal;
import miseenprod.web.Banc.Poste;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * REGLES.md § 9 « Face à un public d'informaticiens » : les panneaux et ordres des autres ne sont jamais envoyés à un
 * poste. Trois robots jouent une partie entière à travers le serveur, avec un rafraîchissement (CL-20) et un onglet
 * qui attend l'arbitre (CL-24) ; puis on regarde tout ce que chaque connexion a reçu.
 */
class FuiteTest {

    private static final Pattern ID = Pattern.compile("\"(m-\\d+)\"");
    private static final int REPETITION = Banc.CONFIG.etapes().getJsonObject("timings").getInt("repeatIgnoreMs");

    @TempDir
    Path dir;

    @Test
    void rienDuPanneauNiDesOrdresDUnAutreJoueurNeFuite() throws IOException {
        try (Banc b = new Banc(dir)) {
            b.graine = 7_654_321_987L;
            Map<String, List<Poste>> postes = new TreeMap<>(); // par place, ses connexions successives
            for (String seat : Draw.SEATS) {
                Poste p = b.joueur(seat, null);
                p.dire("{\"type\":\"ready\",\"name\":\"Robot " + seat + "\"}");
                postes.put(seat, new ArrayList<>(List.of(p)));
            }
            Poste arbitre = b.arbitre();
            arbitre.dire("{\"type\":\"setup\",\"team\":\"Les Robots\"}");
            arbitre.dire(Banc.cmd("openDemo"));

            Poste attente = null;
            Map<String, Integer> touche = new HashMap<>();
            long seq = 0;
            for (int t = 0; !b.serveur.state().phase().equals("finished"); t++) {
                assertTrue(t < 50_000, "bloqué : " + b.serveur.state().phase() + ", étape " + b.serveur.state().stage());
                GameState s = b.serveur.state();
                if (attente == null && s.stage() == 2) {
                    Poste a = postes.get("A").getLast();
                    String jeton = a.jeton();
                    a.couper();
                    postes.get("A").add(b.joueur("A", jeton));
                    attente = b.joueur("C", null);
                }
                for (Robots.Geste g : Robots.gestes(s)) {
                    Integer avant = touche.get(g.module());
                    int now = Robots.maintenant(s);
                    if (avant != null && now - avant < REPETITION) continue;
                    touche.put(g.module(), now);
                    postes.get(g.seat()).getLast().dire(Json.createObjectBuilder().add("type", "action").add("module", g.module())
                            .add("payload", g.payload()).add("seq", ++seq).build().toString());
                }
                b.tic(1, postes.values().stream().map(List::getLast).toArray(Poste[]::new));
            }
            JsonObject result = b.serveur.state().result();
            assertTrue(result.getBoolean("delivered"));
            assertEquals(2, postes.get("A").size(), "A a rafraîchi sa page");

            // 1. chaque place reçoit exactement les messages du moteur pour elle, et le journal rejoue la partie
            Map<String, List<JsonObject>> attendus = new TreeMap<>();
            GameState rejouee = Journal.rejouer(b.journal.fichier(),
                    o -> attendus.computeIfAbsent(o.seat(), k -> new ArrayList<>()).add(Banc.objet(o.message().toString())));
            assertEquals(result, rejouee.result(), "le journal rejoue la partie");
            for (String seat : Draw.SEATS) {
                List<JsonObject> recus = postes.get(seat).stream().flatMap(p -> p.jeu().stream()).map(FuiteTest::sansJeton).toList();
                assertEquals(attendus.get(seat), recus, "messages reçus par " + seat);
            }

            // 2. un poste ne voit que les modules de son panneau ; un ordre n'en nomme aucun
            Map<String, String> proprio = new HashMap<>();
            for (String seat : Draw.SEATS)
                for (Poste p : postes.get(seat))
                    for (JsonObject m : p.jeu()) {
                        JsonObject panel = switch (m.getString("type")) {
                            case "panel" -> m;
                            case "snapshot" -> m.get("panel") instanceof JsonObject o ? o : null;
                            default -> null;
                        };
                        if (panel == null) continue;
                        for (JsonValue x : panel.getJsonArray("modules")) {
                            String avant = proprio.putIfAbsent(x.asJsonObject().getString("id"), seat);
                            assertTrue(avant == null || avant.equals(seat), "module sur deux panneaux");
                        }
                    }
            for (String seat : Draw.SEATS)
                for (Poste p : postes.get(seat))
                    for (JsonObject m : p.jeu()) {
                        Matcher id = ID.matcher(m.toString());
                        if (m.getString("type").equals("order")) assertFalse(id.find(), "un ordre nomme un module : " + m);
                        while (id.find()) assertEquals(seat, proprio.get(id.group(1)), seat + " reçoit " + m);
                    }

            // 3. l'arbitre ne reçoit que l'état de la partie ; l'onglet en attente, rien du jeu, seulement qu'il attend
            assertEquals(Set.of("overview", "result", "ping"), types(arbitre));
            for (JsonObject m : arbitre.recus) assertFalse(ID.matcher(m.toString()).find(), "l'arbitre reçoit un module : " + m);
            assertEquals(Set.of("waiting", "ping"), types(attente));
            assertNull(attente.ferme);

            // 4. la graine ne quitte pas le serveur
            String graine = Long.toString(b.graine);
            for (Poste p : postes.values().stream().flatMap(List::stream).toList())
                for (JsonObject m : p.recus) assertFalse(m.toString().contains(graine), "graine envoyée : " + m);
            for (JsonObject m : arbitre.recus) assertFalse(m.toString().contains(graine), "graine envoyée : " + m);
        }
    }

    private static JsonObject sansJeton(JsonObject m) {
        return m.getString("type").equals("snapshot") ? Json.createObjectBuilder(m).remove("token").build() : m;
    }

    private static Set<String> types(Poste p) {
        return p.recus.stream().map(m -> m.getString("type")).collect(Collectors.toSet());
    }
}
