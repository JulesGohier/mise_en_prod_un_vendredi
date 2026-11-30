package miseenprod.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;

import jakarta.json.Json;
import jakarta.json.JsonArrayBuilder;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import miseenprod.engine.GameEvent.Action;
import miseenprod.engine.GameEvent.OpenDemo;
import miseenprod.engine.GameEvent.Ready;
import miseenprod.engine.GameEvent.Setup;
import miseenprod.engine.GameEvent.SkipToLaunch;
import miseenprod.engine.GameEvent.Tick;
import miseenprod.engine.GameState.Line;
import miseenprod.engine.GameState.Module;
import miseenprod.engine.GameState.Order;
import miseenprod.modules.Gagnants;

/** Une partie de test : les événements envoyés au moteur, les messages reçus, et trois robots qui suivent les ordres. */
final class Partie {

    static final GameConfig CONFIG = new GameConfig(lire("catalogue.json"), lire("etapes.json"));
    /**
     * Les minuteries d'avant le 30 nov. 2026 (15, 25 et 40 s par ordre, 15 s pour le lancement) : la config du jeu
     * n'en a plus, mais le moteur sait toujours les appliquer si on les remet dans etapes.json.
     */
    static final GameConfig MINUTEE = minutee(CONFIG);
    static final int TICK = CONFIG.timing("tickMs");
    static final int LAST = CONFIG.lastStage();

    /** Une action d'ordre à faire maintenant, et qui la lit. */
    record Todo(String reader, Line line, boolean launch) {}

    final GameConfig config;
    GameState s = GameState.initial();
    final List<GameEvent> journal = new ArrayList<>();
    final List<Outgoing> sent = new ArrayList<>();
    List<Outgoing> last = List.of();
    private long seq;
    private final Map<String, Integer> acted = new HashMap<>();

    static JsonObject lire(String file) {
        try (JsonReader r = Json.createReader(Files.newBufferedReader(Path.of("..", "config", file)))) {
            return r.readObject();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    Partie() {
        this(CONFIG);
    }

    Partie(GameConfig config) {
        this.config = config;
    }

    private static GameConfig minutee(GameConfig c) {
        List<Integer> ordres = List.of(0, 15_000, 15_000, 25_000, 25_000, 40_000, 40_000);
        JsonArrayBuilder stages = Json.createArrayBuilder();
        for (int i = 0; i <= c.lastStage(); i++)
            stages.add(Json.createObjectBuilder(c.stage(i)).add("orderMs", i == 0 ? JsonValue.NULL : Json.createValue(ordres.get(i))));
        JsonObject timings = Json.createObjectBuilder(c.etapes().getJsonObject("timings")).add("launchOrderMs", 15_000).build();
        return new GameConfig(c.catalogue(), Json.createObjectBuilder(c.etapes()).add("timings", timings).add("stages", stages).build());
    }

    static Partie lobby() {
        return lobby(CONFIG);
    }

    static Partie lobby(GameConfig config) {
        Partie p = new Partie(config);
        p.send(new Setup("Les Robots"));
        for (String seat : Draw.SEATS) p.send(new Ready(seat, "Robot " + seat));
        return p;
    }

    static Partie demo(long seed) {
        return demo(seed, CONFIG);
    }

    static Partie demo(long seed, GameConfig config) {
        Partie p = lobby(config);
        p.send(new OpenDemo(seed));
        return p;
    }

    /** L'étape 1 en jeu, ses premiers ordres donnés : la démo est sautée et lancée. */
    static Partie stage1(long seed) {
        return stage1(seed, CONFIG);
    }

    static Partie stage1(long seed, GameConfig config) {
        Partie p = demo(seed, config);
        p.send(new SkipToLaunch());
        p.press();
        p.until(x -> x.s.phase.equals("playing"), 100);
        return p;
    }

    /** Une autre partie qui part du même état : l'état n'est jamais modifié par le moteur. */
    Partie fork() {
        Partie p = new Partie(config);
        p.s = s;
        p.seq = seq;
        return p;
    }

    List<Outgoing> send(GameEvent e) {
        StepResult r = Engine.step(s, e, config);
        s = r.state();
        last = r.out();
        journal.add(e);
        sent.addAll(last);
        return last;
    }

    void tick(int n) {
        for (int i = 0; i < n; i++) send(new Tick());
    }

    void until(Predicate<Partie> stop, int maxTicks) {
        for (int t = 0; !stop.test(this); t++) {
            if (t >= maxTicks) fail("pas atteint en " + maxTicks + " tics : " + s.phase + ", étape " + s.stage);
            tick(1);
        }
    }

    List<Outgoing> act(String seat, String module, JsonObject payload) {
        return send(new Action(seat, module, payload, seq++));
    }

    List<Outgoing> act(Module m, JsonObject payload) {
        return act(m.seat, m.id, payload);
    }

    Module button() {
        return s.modules.get(s.launch.module);
    }

    List<Outgoing> press() {
        return act(button(), GameState.obj("hits", 1));
    }

    Order order(String reader) {
        return s.seats.get(reader).order;
    }

    Module module(Line l) {
        return s.modules.get(l.module);
    }

    /** Un geste qui mène ce module au but. */
    JsonObject win(Module m, Object goal) {
        return Gagnants.pour(m.logic.logic(), m.config, m.value, goal).get(0);
    }

    List<Outgoing> solve(Line l) {
        return act(module(l), win(module(l), l.goal));
    }

    /** Un module libre (ni réservé ni bouton de lancement) de cette logique, chez la première place qui en a un. */
    Module free(String logic) {
        return Draw.SEATS.stream().flatMap(seat -> s.modules.values().stream()
                .filter(m -> m.seat.equals(seat) && !m.reserved && !m.plate.launch() && m.logic.logic().equals(logic)))
                .findFirst().orElseThrow();
    }

    /** Un module libre (ni réservé ni bouton de lancement) de cette logique, chez cette place. */
    Module free(String seat, String logic) {
        return s.modules.values().stream()
                .filter(m -> m.seat.equals(seat) && !m.reserved && !m.plate.launch() && m.logic.logic().equals(logic))
                .findFirst().orElseThrow();
    }

    /** Ce que demandent les ordres en cours : la première action non cochée d'un ordre numéroté, toutes sinon. */
    List<Todo> todo() {
        List<Todo> l = new ArrayList<>();
        for (String reader : Draw.SEATS) {
            Order o = order(reader);
            if (o == null) continue;
            for (Line line : o.lines) {
                if (line.done) continue;
                l.add(new Todo(reader, line, o.launch));
                if (o.numbered) break;
            }
        }
        return l;
    }

    /**
     * Les trois robots : à chaque tic, chacun fait ce que demandent les ordres (lancement compris), sauf ce que
     * {@code idle} leur dit de laisser, sans toucher deux fois un module en moins de 300 ms (CL-04).
     */
    void robots(Predicate<Partie> stop, Predicate<Todo> idle, int maxTicks) {
        int repeat = config.timing("repeatIgnoreMs");
        for (int t = 0; !stop.test(this); t++) {
            if (t >= maxTicks) fail("bloqué : " + s.phase + ", étape " + s.stage + ", chrono " + s.chrono);
            for (Todo todo : todo()) {
                Module m = s.modules.get(todo.line().module);
                Integer at = acted.get(todo.line().module);
                if (m == null || idle.test(todo) || (at != null && s.now - at < repeat)) continue;
                acted.put(m.id, s.now);
                solve(todo.line());
            }
            invariants();
            tick(1);
        }
    }

    /** CL-07 : avant la prod, au plus 9 modules réservés ; en prod, la réserve contient exactement ce qu'il reste à demander. */
    void invariants() {
        if (!s.phase.equals("playing") && !s.phase.equals("demo-guided")) return;
        boolean allServe = s.total + 1 == s.modules.size();
        if (!allServe) {
            assertTrue(s.modules.values().stream().filter(m -> m.reserved).count() <= 9, "plus de 9 modules réservés");
            return;
        }
        for (String seat : Draw.SEATS) {
            long reserve = s.modules.values().stream().filter(m -> m.seat.equals(seat) && !m.served && !m.plate.launch()).count();
            int asked = 0;
            for (GameState.Seat st : s.seats.values()) {
                for (List<String> shape : st.shapes) asked += (int) shape.stream().filter(seat::equals).count();
                if (st.order != null && !st.order.launch && !st.order.complete())
                    asked += (int) st.order.lines.stream().filter(l -> l.seat.equals(seat)).count();
            }
            assertEquals(asked, reserve, "réserve de " + seat + " en prod");
        }
    }

    /** Les messages du dernier pas envoyés à cette place et de ce type. */
    List<JsonObject> got(String seat, String type) {
        return last.stream().filter(o -> o.seat().equals(seat) && o.message().getString("type").equals(type))
                .map(Outgoing::message).toList();
    }
}
