package miseenprod.engine;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonObjectBuilder;
import jakarta.json.JsonValue;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.TreeMap;
import miseenprod.modules.ComponentLogic;

/**
 * État d'une partie (lot L6). Seul {@link Engine#step} le fait avancer, toujours sur une copie : l'état reçu ne change
 * jamais. Le serveur (L7) le garde, et le lit par les accesseurs publics et {@link #overview}.
 *
 * <p>Le temps du moteur ({@code now}) n'avance qu'avec les tics, sauf pendant une pause. Le hasard vient de la graine
 * et d'un compteur de tirages : la graine et le journal des événements rejouent la partie.
 */
public final class GameState {

    String phase = "lobby";
    int stage;
    String stageName = "";
    int cols, rows;
    String team;
    final Map<String, String> names = new TreeMap<>();
    long seed, draws;
    Draw draw;
    int nextId = 1;
    int now, chrono, penalties, errors, expired, actions, done, total;
    boolean delivered;
    /** Ce qu'il reste à la démo libre, au compte à rebours ou à la transition. */
    int phaseLeft;
    /** Phase coupée par la pause, ce qu'il lui restait, et vrai pendant le compte à rebours de reprise. */
    String interrupted;
    int interruptedLeft;
    boolean resuming;
    Launch launch;
    /** Les plaques de l'étape, par identifiant (uniques sur toute la partie), panneau A puis B puis C. */
    final Map<String, Module> modules = new LinkedHashMap<>();
    final Map<String, Seat> seats = new TreeMap<>();

    GameState() {
        for (String s : Draw.SEATS) seats.put(s, new Seat());
    }

    public static GameState initial() {
        return new GameState();
    }

    public String phase() { return phase; }

    /** 0 pour la démo, puis 1 à 6. */
    public int stage() { return stage; }

    public String team() { return team; }

    /** La graine du tirage : à garder au journal, à ne pas montrer avant la fin (REGLES.md § 9). */
    public long seed() { return seed; }

    /** Les prénoms des joueurs prêts, par place. */
    public Map<String, String> names() { return Collections.unmodifiableMap(names); }

    /** Le résultat de la partie finie (message {@code result}), sinon null. */
    public JsonObject result() {
        if (!phase.equals("finished")) return null;
        return obj("type", "result", "delivered", delivered, "timeMs", chrono, "penaltyMs", penalties,
                "finalMs", chrono + penalties, "errors", errors, "expired", expired, "actions", actions);
    }

    /** Message {@code overview} pour l'arbitre ; {@code connected} : les places dont L7 a des nouvelles. */
    public JsonObject overview(Set<String> connected) {
        List<JsonObject> list = new ArrayList<>();
        for (String s : Draw.SEATS)
            list.add(obj("seat", s, "name", names.get(s), "connected", connected.contains(s), "ready", names.containsKey(s)));
        return obj("type", "overview", "team", team, "stage", stageJson(), "progress", progressJson(), "seats", list,
                "launch", launch == null ? null : obj("announcer", launch.announcer, "holder", launch.holder));
    }

    /** Un tirage à part, rejouable : la graine et le rang du tirage. */
    SplittableRandom rng() {
        return new SplittableRandom(seed + ++draws * 0x9E3779B97F4A7C15L);
    }

    GameState copy() {
        GameState c = new GameState();
        c.phase = phase;
        c.stage = stage;
        c.stageName = stageName;
        c.cols = cols;
        c.rows = rows;
        c.team = team;
        c.names.putAll(names);
        c.seed = seed;
        c.draws = draws;
        c.draw = draw;
        c.nextId = nextId;
        c.now = now;
        c.chrono = chrono;
        c.penalties = penalties;
        c.errors = errors;
        c.expired = expired;
        c.actions = actions;
        c.done = done;
        c.total = total;
        c.delivered = delivered;
        c.phaseLeft = phaseLeft;
        c.interrupted = interrupted;
        c.interruptedLeft = interruptedLeft;
        c.resuming = resuming;
        c.launch = launch == null ? null : launch.copy();
        modules.forEach((id, m) -> c.modules.put(id, m.copy()));
        seats.forEach((s, st) -> c.seats.put(s, st.copy()));
        return c;
    }

    // ---------- vues : les objets des messages de contrat/ ----------

    JsonObject stageJson() {
        return obj("stage", stage, "name", stageName, "phase", phase);
    }

    JsonObject progressJson() {
        return obj("done", done, "total", total, "elapsedMs", chrono, "penaltyMs", penalties);
    }

    /** Le panneau d'une place, ou null s'il n'y en a pas (accueil). */
    JsonObject panelJson(String seat) {
        List<JsonObject> list = new ArrayList<>();
        for (Module m : modules.values())
            if (m.seat.equals(seat))
                list.add(obj("id", m.id, "component", m.plate.entry().getString("component"), "label", m.plate.entry().getString("label"),
                        "col", m.plate.col(), "row", m.plate.row(), "props", m.logic.props(m.config), "value", m.valueJson()));
        return list.isEmpty() ? null : obj("stage", stage, "cols", cols, "rows", rows, "modules", list);
    }

    /** L'ordre lu par une place, jamais les modules visés (REGLES.md § 9) ; null avant le premier. */
    JsonObject orderJson(String seat) {
        Order o = seats.get(seat).order;
        if (o == null) return null;
        List<JsonObject> lines = new ArrayList<>();
        for (Line l : o.lines) lines.add(obj("text", l.text, "done", l.done));
        return obj("exclamation", o.exclamation, "lines", lines, "numbered", o.numbered,
                "remainingMs", o.leftMs == null ? null : Math.max(0, o.leftMs), "totalMs", o.totalMs);
    }

    /** Sans {@code token}, que L7 ajoute. */
    JsonObject snapshot(String seat) {
        return obj("type", "snapshot", "seat", seat, "name", names.get(seat), "stage", stageJson(), "progress", progressJson(),
                "panel", panelJson(seat), "order", orderJson(seat));
    }

    /** {@code obj("type", "value", "module", "m-07")} : paires clé, valeur. */
    static JsonObject obj(Object... kv) {
        JsonObjectBuilder b = Json.createObjectBuilder();
        for (int i = 0; i < kv.length; i += 2) b.add((String) kv[i], json(kv[i + 1]));
        return b.build();
    }

    /** {@code obj} précédé de {@code type}. */
    static JsonObject typed(String type, JsonObject o) {
        JsonObjectBuilder b = Json.createObjectBuilder().add("type", type);
        o.forEach(b::add);
        return b.build();
    }

    private static JsonValue json(Object v) {
        return switch (v) {
            case null -> JsonValue.NULL;
            case JsonValue j -> j;
            case String s -> Json.createValue(s);
            case Integer n -> Json.createValue(n);
            case Boolean b -> b ? JsonValue.TRUE : JsonValue.FALSE;
            case List<?> l -> {
                var a = Json.createArrayBuilder();
                l.forEach(x -> a.add(json(x)));
                yield a.build();
            }
            default -> throw new IllegalArgumentException("pas de JSON pour " + v.getClass());
        };
    }

    // ---------- ce que contient l'état ----------

    /** Une plaque de l'étape : sa logique (L3, L4), sa valeur et ce qu'en sait le moteur. */
    static final class Module {
        final String id, seat;
        final Draw.Plate plate;
        final ComponentLogic<Object, Object, Object, Object> logic;
        final Object config;
        Object value;
        /** Visé par un ordre en cours (REGLES.md § 4, réservation). */
        boolean reserved;
        /** Coché dans un ordre en cours ; servi : dans un ordre réussi. Le voyant est vert dans les deux cas. */
        boolean checked, served;
        /** Dernier geste pris en compte (CL-04). */
        int touched = Integer.MIN_VALUE / 2;
        /** Valeur d'avant la dernière erreur, et son moment (droit de corriger, CL-03). */
        Object errorBefore;
        int errorAt;
        /** Fin du voyant orange (ou du vert bref de la démo libre), −1 sans minuterie. */
        int ledUntil = -1;

        Module(String id, String seat, Draw.Plate plate, ComponentLogic<Object, Object, Object, Object> logic, Object config, Object value) {
            this.id = id;
            this.seat = seat;
            this.plate = plate;
            this.logic = logic;
            this.config = config;
            this.value = value;
        }

        boolean green() { return checked || served; }

        JsonValue valueJson() { return logic.valueJson(config, value); }

        /** Les valeurs des logiques sont immuables : on peut les partager. */
        Module copy() {
            Module m = new Module(id, seat, plate, logic, config, value);
            m.reserved = reserved;
            m.checked = checked;
            m.served = served;
            m.touched = touched;
            m.errorBefore = errorBefore;
            m.errorAt = errorAt;
            m.ledUntil = ledUntil;
            return m;
        }
    }

    /** Ce que le moteur suit pour une place, dans l'étape. */
    static final class Seat {
        /** L'ordre qu'elle lit : en cours, réussi (en attendant le suivant), vide (« Reste à l'écoute ») ou de lancement. */
        Order order;
        /** Les formes de ses prochains ordres : la place visée par chaque action (Draw, scénario des ordres). */
        final ArrayDeque<List<String>> shapes = new ArrayDeque<>();
        /** Moment du prochain ordre après une réussite, −1 sinon. */
        int nextAt = -1;
        int frozenUntil;
        /** Moments de ses dernières erreurs (anti-matraquage). */
        final ArrayDeque<Integer> errorTimes = new ArrayDeque<>();
        /** Ordres déjà reçus dans l'étape (familles de la démo). */
        int issued;

        Seat copy() {
            Seat c = new Seat();
            c.order = order == null ? null : order.copy();
            c.shapes.addAll(shapes);
            c.nextAt = nextAt;
            c.frozenUntil = frozenUntil;
            c.errorTimes.addAll(errorTimes);
            c.issued = issued;
            return c;
        }
    }

    static final class Order {
        String exclamation = "";
        List<Line> lines = new ArrayList<>();
        boolean numbered, launch;
        /** null : sans limite (démo, ordre vide). */
        Integer totalMs, leftMs;
        List<String> shape = List.of();

        boolean complete() {
            return lines.stream().allMatch(l -> l.done);
        }

        Order copy() {
            Order c = new Order();
            c.exclamation = exclamation;
            lines.forEach(l -> c.lines.add(l.copy()));
            c.numbered = numbered;
            c.launch = launch;
            c.totalMs = totalMs;
            c.leftMs = leftMs;
            c.shape = shape;
            return c;
        }
    }

    /** Une action d'ordre : la place et le module visés, le but (type G de la logique) et la phrase. */
    static final class Line {
        final String seat, module, text;
        final Object goal;
        boolean done;

        Line(String seat, String module, Object goal, String text) {
            this.seat = seat;
            this.module = module;
            this.goal = goal;
            this.text = text;
        }

        Line copy() {
            Line c = new Line(seat, module, goal, text);
            c.done = done;
            return c;
        }
    }

    static final class Launch {
        final String announcer, holder, module;
        /** L'ordre de lancement est donné. */
        boolean active;
        /** Appuis ignorés jusque-là, après un appui trop tôt (CL-12). */
        int lockedUntil;

        Launch(String announcer, String holder, String module) {
            this.announcer = announcer;
            this.holder = holder;
            this.module = module;
        }

        Launch copy() {
            Launch c = new Launch(announcer, holder, module);
            c.active = active;
            c.lockedUntil = lockedUntil;
            return c;
        }
    }
}
