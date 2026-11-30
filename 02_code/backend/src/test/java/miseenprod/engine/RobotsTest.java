package miseenprod.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;

/**
 * Lot L6, « Fini quand » : trois robots jouent des parties complètes (démo guidée, six étapes, lancements, ordres qui
 * expirent en prod) sans blocage, jusqu'au site livré. Au passage : la réserve de la prod (CL-07), les familles de la
 * démo, le format des messages (contrat/), rien d'un autre panneau envoyé à une place, et le rejeu du journal.
 */
class RobotsTest {

    static final int GAMES = 10;

    @Test
    void troisRobotsJouentDesPartiesCompletes() {
        for (long seed = 0; seed < GAMES; seed++) {
            Partie p = Partie.demo(seed);
            Map<String, List<String>> families = new TreeMap<>();
            Set<String> seen = new HashSet<>();
            // en prod, A laisse expirer ses trois premiers ordres
            p.robots(x -> {
                if (x.s.stage == 0)
                    for (Partie.Todo t : x.todo())
                        if (!t.launch() && seen.add(t.line().module))
                            families.computeIfAbsent(t.line().seat, k -> new ArrayList<>()).add(family(x.module(t.line()).logic.logic()));
                return x.s.phase.equals("finished");
            }, t -> p.s.stage == Partie.LAST && p.s.expired < 3 && t.reader().equals("A") && !t.launch(), 50_000);

            String where = "graine " + seed;
            JsonObject result = p.s.result();
            assertTrue(result.getBoolean("delivered"), where);
            assertEquals(3, result.getInt("expired"), where);
            assertEquals(0, result.getInt("errors"), where);
            assertEquals(122 + 6, result.getInt("actions"), where); // REGLES.md § 4 : sur 128 (grille de 5 × 4)
            for (String seat : Draw.SEATS)
                assertEquals(List.of("appui", "bascule", "régler"), families.get(seat).stream().sorted().toList(), where + ", démo de " + seat);
            contract(p.sent);
            noLeak(p.sent);

            Partie replay = new Partie();
            p.journal.forEach(replay::send);
            assertEquals(p.sent, replay.sent, where + " : le journal rejoue la partie");
        }
    }

    private static String family(String logic) {
        return logic.equals("nombre") || logic.equals("choix") ? "régler" : logic;
    }

    /** Chaque message a les clés de son exemple dans contrat/ ; le snapshot, toutes sauf token (ajouté par L7). */
    static void contract(List<Outgoing> sent) {
        Map<String, Set<String>> keys = new HashMap<>();
        for (Outgoing o : sent) {
            JsonObject m = o.message();
            String type = m.getString("type");
            Set<String> expected = keys.computeIfAbsent(type, t -> new TreeSet<>(example(t).keySet()));
            Set<String> got = new TreeSet<>(m.keySet());
            if (type.equals("snapshot")) got.add("token");
            assertEquals(expected, got, type);
            if (type.equals("panel")) {
                Set<String> module = new TreeSet<>(example("panel").getJsonArray("modules").getJsonObject(0).keySet());
                for (JsonValue x : m.getJsonArray("modules")) assertEquals(module, new TreeSet<>(x.asJsonObject().keySet()), "module du panel");
            }
        }
    }

    /** Un poste ne reçoit que ses propres modules, et un ordre ne nomme jamais un module (REGLES.md § 9). */
    static void noLeak(List<Outgoing> sent) {
        Map<String, String> owner = new HashMap<>();
        for (Outgoing o : sent) {
            JsonObject m = o.message();
            switch (m.getString("type")) {
                case "panel" -> m.getJsonArray("modules").forEach(x -> owner.put(x.asJsonObject().getString("id"), o.seat()));
                case "value", "status" -> assertEquals(o.seat(), owner.get(m.getString("module")), m.toString());
                case "order" -> assertFalse(m.toString().contains("\"m-"), m.toString());
                default -> {}
            }
        }
    }

    static JsonObject example(String type) {
        try (JsonReader r = Json.createReader(Files.newBufferedReader(Path.of("..", "contrat", type + ".json")))) {
            return r.readObject();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
