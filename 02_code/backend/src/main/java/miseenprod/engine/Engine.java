package miseenprod.engine;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import miseenprod.engine.GameEvent.Abort;
import miseenprod.engine.GameEvent.Action;
import miseenprod.engine.GameEvent.Join;
import miseenprod.engine.GameEvent.OpenDemo;
import miseenprod.engine.GameEvent.Pause;
import miseenprod.engine.GameEvent.Penalty;
import miseenprod.engine.GameEvent.Ready;
import miseenprod.engine.GameEvent.RestartDemo;
import miseenprod.engine.GameEvent.Resume;
import miseenprod.engine.GameEvent.Setup;
import miseenprod.engine.GameEvent.SkipToLaunch;
import miseenprod.engine.GameEvent.Tick;
import miseenprod.engine.GameEvent.Validate;
import miseenprod.engine.GameState.Launch;
import miseenprod.engine.GameState.Line;
import miseenprod.engine.GameState.Module;
import miseenprod.engine.GameState.Order;
import miseenprod.engine.GameState.Seat;
import miseenprod.modules.Bascule;
import miseenprod.modules.Choix;
import miseenprod.modules.ComponentLogic;
import miseenprod.modules.Geste;
import miseenprod.modules.MultiReglage;
import miseenprod.modules.Nombre;
import miseenprod.modules.Relier;
import miseenprod.modules.Sequence;
import miseenprod.modules.Vitesse;

/**
 * Moteur de partie (lot L6, REGLES.md § 9 « Le moteur ») : vie des ordres, démo et étapes, lancement, réserve de la
 * prod, erreurs et pénalités, score, limite de 12:00. Pur : ni réseau, ni horloge, ni hasard hors de la graine.
 * Les messages traités l'un après l'autre, tics compris, tranchent les cas limites (CL-01, CL-10, CL-11, CL-13).
 */
public final class Engine {

    /** Les douze logiques (L3, L4), par leur nom de catalogue.json. */
    static final Map<String, ComponentLogic<?, ?, ?, ?>> LOGICS = Stream.of(
                    Geste.APPUI, Geste.MAINTIEN, Geste.RAFALE, Geste.VISER, Geste.TIMING, new Bascule(), new Nombre(),
                    new Choix(), new Vitesse(), new Relier(), new MultiReglage(), new Sequence())
            .collect(Collectors.toUnmodifiableMap(ComponentLogic::logic, l -> l));

    /** Familles de la démo guidée : chacun en exécute une de chaque (REGLES.md § 2). */
    private static final List<Set<String>> FAMILIES = List.of(Set.of("appui"), Set.of("bascule"), Set.of("nombre", "choix"));
    private static final Set<String> IN_GAME = Set.of("demo-free", "demo-guided", "countdown", "playing", "transition");
    private static final Set<String> ACTING = Set.of("demo-free", "demo-guided", "playing");
    private static final List<String> SEATS = Draw.SEATS;

    /**
     * Classement (REGLES.md § 4), sur les messages {@code result} : site livré d'abord, par temps final, puis le moins
     * d'erreurs, puis le moins d'ordres expirés ; ensuite le site non livré, par actions faites, puis le moins d'erreurs.
     */
    public static final Comparator<JsonObject> RANKING = Comparator
            .<JsonObject>comparingInt(r -> r.getBoolean("delivered") ? 0 : 1)
            .thenComparingInt(r -> r.getBoolean("delivered") ? r.getInt("finalMs") : -r.getInt("actions"))
            .thenComparingInt(r -> r.getInt("errors"))
            .thenComparingInt(r -> r.getBoolean("delivered") ? r.getInt("expired") : 0);

    private GameState s;
    private final GameConfig c;
    private final List<Outgoing> out = new ArrayList<>();

    private Engine(GameState s, GameConfig c) {
        this.s = s;
        this.c = c;
    }

    /** L'état reçu ne change pas : le moteur travaille sur une copie, qu'il renvoie avec les messages à envoyer. */
    public static StepResult step(GameState state, GameEvent event, GameConfig config) {
        Engine e = new Engine(state.copy(), config);
        e.handle(event);
        return new StepResult(e.s, List.copyOf(e.out));
    }

    private void handle(GameEvent event) {
        switch (event) {
            case Tick t -> tick();
            case Join j -> join(j.seat());
            case Ready r -> ready(r.seat(), r.name());
            case Action a -> action(a.seat(), a.module(), a.payload());
            case Setup t -> {
                if (s.phase.equals("lobby") && t.team() != null) s.team = cut(t.team(), 40);
            }
            case OpenDemo o -> {
                if (s.phase.equals("lobby") && s.names.size() == SEATS.size()) openDemo(o.seed());
            }
            case SkipToLaunch k -> skipToLaunch();
            case RestartDemo r -> {
                if (inDemo()) startDemo();
            }
            case Pause p -> pause();
            case Resume r -> {
                if (s.phase.equals("paused")) {
                    s.resuming = true;
                    s.phaseLeft = c.timing("resumeCountdownMs");
                    phase("countdown");
                }
            }
            case Abort a -> {
                if (!s.phase.equals("lobby")) reset(true);
            }
            case Validate v -> {
                // à l'accueil (après un abandon, CL-36) : « Nouvelle équipe », l'équipe et les prénoms s'effacent
                if (s.phase.equals("finished") || s.phase.equals("lobby")) reset(false);
            }
            // pas de pénalité à l'accueil, en démo ni après la fin
            case Penalty p -> {
                if (p.ms() > 0 && s.stage > 0 && (IN_GAME.contains(s.phase) || s.phase.equals("paused"))) penalize(p.ms());
            }
        }
    }

    // ---------- accueil ----------

    private void join(String seat) {
        if (!s.seats.containsKey(seat)) return;
        send(seat, s.snapshot(seat));
        // le snapshot ne porte pas les voyants (convention de L5)
        for (Module m : s.modules.values()) if (m.seat.equals(seat) && m.green()) status(m, "ok");
        if (s.phase.equals("finished")) send(seat, s.result());
    }

    private void ready(String seat, String name) {
        if (!s.phase.equals("lobby") || !s.seats.containsKey(seat) || name == null) return;
        String n = cut(name, 20);
        if (n == null) return;
        s.names.put(seat, n);
        send(seat, s.snapshot(seat));
    }

    /** Abandon : la même équipe rejoue, avec un nouveau tirage. Validation, ou nouvelle équipe à l'accueil : place à l'équipe suivante. */
    private void reset(boolean sameTeam) {
        GameState old = s;
        s = GameState.initial();
        s.nextId = old.nextId;
        if (sameTeam) {
            s.team = old.team;
            s.names.putAll(old.names);
        }
        for (String seat : SEATS) send(seat, s.snapshot(seat));
    }

    // ---------- déroulé ----------

    private void openDemo(long seed) {
        s.seed = seed;
        s.draw = Draw.of(c.catalogue(), c.etapes(), seed);
        startDemo();
    }

    private void startDemo() {
        prepare(0);
        s.phaseLeft = c.timing("demoFreeMs");
        phase("demo-free");
    }

    private boolean inDemo() {
        return s.stage == 0 && (s.phase.equals("demo-free") || s.phase.equals("demo-guided"));
    }

    private void skipToLaunch() {
        if (!inDemo()) return;
        if (s.phase.equals("demo-free")) phase("demo-guided");
        for (String seat : SEATS) {
            Seat st = s.seats.get(seat);
            release(st.order);
            st.shapes.clear();
            st.nextAt = -1;
            st.order = new Order();
            sendOrder(seat);
        }
        allDone();
    }

    /** Les panneaux de l'étape i, envoyés aux trois places, avec les valeurs de départ et les identifiants. */
    private void prepare(int i) {
        JsonObject cfg = c.stage(i);
        Draw.Stage ds = s.draw.stages().get(i);
        s.stage = i;
        s.stageName = cfg.getString("name");
        s.cols = cfg.getInt("cols");
        s.rows = cfg.getInt("rows");
        s.modules.clear();
        RandomGenerator r = s.rng();
        JsonObject comps = c.catalogue().getJsonObject("components");
        String launch = null;
        s.total = 0;
        for (String seat : SEATS) {
            for (Draw.Plate p : ds.panels().get(seat)) {
                @SuppressWarnings("unchecked")
                var logic = (ComponentLogic<Object, Object, Object, Object>) LOGICS.get(
                        comps.getJsonObject(p.entry().getString("component")).getString("logic"));
                Object config = logic.config(p.entry());
                String id = String.format("m-%02d", s.nextId++);
                s.modules.put(id, new Module(id, seat, p, logic, config, logic.initialValue(config, r)));
                if (p.launch()) launch = id;
            }
            Seat st = new Seat();
            st.shapes.addAll(ds.orders().get(seat));
            st.shapes.forEach(f -> s.total += f.size());
            s.seats.put(seat, st);
        }
        s.launch = new Launch(ds.announcer(), ds.holder(), launch);
        s.done = 0;
        for (String seat : SEATS) send(seat, GameState.typed("panel", s.panelJson(seat)));
        progress();
    }

    private void phase(String phase) {
        s.phase = phase;
        all(GameState.typed("stage", s.stageJson()));
    }

    private void pause() {
        if (!IN_GAME.contains(s.phase)) return;
        // une pause pendant la reprise garde la phase coupée d'origine
        if (!s.resuming) {
            s.interrupted = s.phase;
            s.interruptedLeft = s.phaseLeft;
        }
        s.resuming = false;
        phase("paused");
    }

    private void tick() {
        if (s.phase.equals("paused")) return;
        int dt = c.timing("tickMs");
        s.now += dt;
        switch (s.phase) {
            case "demo-free" -> {
                if ((s.phaseLeft -= dt) <= 0) {
                    phase("demo-guided");
                    startOrders();
                }
            }
            case "countdown", "transition" -> {
                if ((s.phaseLeft -= dt) <= 0) endCountdown();
            }
            case "demo-guided" -> advance(dt, false);
            case "playing" -> {
                s.chrono += dt;
                if (s.chrono >= c.timing("limitMs")) { // CL-09, CL-10 : ce qui est arrivé avant ce tic compte
                    finish(false);
                    return;
                }
                advance(dt, true);
            }
            default -> {}
        }
        for (Module m : s.modules.values())
            if (m.ledUntil >= 0 && s.now >= m.ledUntil) {
                m.ledUntil = -1;
                status(m, m.green() ? "ok" : null);
            }
    }

    private void endCountdown() {
        if (s.resuming) {
            s.resuming = false;
            s.phaseLeft = s.interruptedLeft;
            String p = s.interrupted;
            s.interrupted = null;
            phase(p);
            return;
        }
        phase("playing");
        startOrders();
    }

    private void startOrders() {
        for (String seat : SEATS) nextOrder(seat);
    }

    /** Ordre suivant après une réussite (1 s), et expiration des ordres quand le chrono tourne. */
    private void advance(int dt, boolean timed) {
        for (String seat : SEATS) {
            Seat st = s.seats.get(seat);
            if (st.nextAt >= 0) {
                if (s.now >= st.nextAt) nextOrder(seat);
                continue;
            }
            Order o = st.order;
            if (!timed || o == null || o.leftMs == null || o.complete()) continue;
            o.leftMs -= dt;
            if (o.leftMs > 0) continue;
            if (o.launch) { // CL-14 : 10 s, et le même ordre repart
                penalize(c.penalty("launchMs"));
                o.leftMs = o.totalMs;
                sendOrder(seat);
            } else expire(seat);
        }
    }

    // ---------- ordres ----------

    private void nextOrder(String reader) {
        Seat st = s.seats.get(reader);
        st.nextAt = -1;
        List<String> shape = st.shapes.poll();
        if (shape == null) { // « Reste à l'écoute »
            st.order = new Order();
            sendOrder(reader);
            allDone();
            return;
        }
        st.order = create(shape, Set.of(), st.issued++);
        sendOrder(reader);
    }

    /**
     * Un ordre de la forme donnée (REGLES.md § 4, création et réservation) : pour chaque action, un module libre de la
     * place visée, avec un but différent de sa valeur. {@code avoid} : les modules d'un ordre expiré, repris en dernier.
     */
    private Order create(List<String> shape, Set<String> avoid, int rank) {
        JsonObject cfg = c.stage(s.stage);
        RandomGenerator r = s.rng();
        Order o = new Order();
        o.shape = shape;
        o.numbered = cfg.getBoolean("ordered");
        o.totalMs = s.stage == 0 || cfg.isNull("orderMs") ? null : cfg.getInt("orderMs");
        o.leftMs = o.totalMs;
        o.exclamation = exclamation(r);
        Set<String> family = null;
        if (s.stage == 0 && rank >= 0 && rank < FAMILIES.size()) { // le k-ième ordre de chacun vise une place différente
            List<Set<String>> f = new ArrayList<>(FAMILIES);
            Collections.shuffle(f, new SplittableRandom(s.seed));
            family = f.get(rank);
        }
        for (String target : shape) {
            Module m = null;
            Object goal = null;
            for (Module cand : candidates(target, avoid, family, r)) {
                goal = goal(cand, r);
                if (goal != null) {
                    m = cand;
                    break;
                }
            }
            if (m == null) throw new IllegalStateException("CL-07 : plus aucune commande libre chez " + target + ", étape " + s.stage);
            m.reserved = true;
            o.lines.add(new Line(target, m.id, goal, "Faut " + m.logic.describe(m.config, goal) + " !"));
        }
        return o;
    }

    /** Les modules libres d'une place, dans l'ordre où les essayer : au hasard, mais pas encore validés, puis ceux d'un ordre expiré. */
    private List<Module> candidates(String seat, Set<String> avoid, Set<String> family, RandomGenerator r) {
        boolean allServe = allServe();
        List<Module> l = new ArrayList<>();
        for (Module m : s.modules.values())
            if (m.seat.equals(seat) && !m.plate.launch() && !m.reserved && !(allServe && m.served)
                    && (family == null || family.contains(m.logic.logic()))) l.add(m);
        Collections.shuffle(l, r);
        l.sort(Comparator.comparingInt(m -> (avoid.contains(m.id) ? 2 : 0) + (m.green() ? 1 : 0)));
        return l;
    }

    /**
     * Un but pour ce module, ou null s'il n'en a plus (fils 29 tous coupés, câbles 34 tous reliés). En prod, la
     * commande épuisée est remise à sa valeur de départ (REGLES.md § 4, « Commande épuisée »).
     */
    private Object goal(Module m, RandomGenerator r) {
        try {
            return m.logic.randomGoal(m.config, m.value, r);
        } catch (IllegalStateException exhausted) {
            if (!allServe()) return null;
            m.value = m.logic.initialValue(m.config, r);
            value(m);
            return m.logic.randomGoal(m.config, m.value, r);
        }
    }

    /** « Tout sert » (la prod) : chaque commande des trois panneaux est demandée une fois, le lancement compris. */
    private boolean allServe() {
        return s.total + 1 == s.modules.size();
    }

    private String exclamation(RandomGenerator r) {
        var list = c.catalogue().getJsonArray("exclamations");
        return list.getJsonObject(r.nextInt(list.size())).getString("text");
    }

    private void release(Order o) {
        if (o != null) for (Line l : o.lines) s.modules.get(l.module).reserved = false;
    }

    private void success(String reader) {
        Seat st = s.seats.get(reader);
        for (Line l : st.order.lines) {
            Module m = s.modules.get(l.module);
            m.reserved = false;
            m.checked = false;
            m.served = true;
        }
        s.done += st.order.lines.size();
        if (s.stage > 0) s.actions += st.order.lines.size(); // la démo ne compte pas
        sendOrder(reader);
        progress();
        st.nextAt = s.now + c.timing("nextOrderDelayMs");
    }

    /** 5 s, et un ordre de même forme avec d'autres commandes ; les actions cochées ne comptent plus (CL-02). */
    private void expire(String reader) {
        Seat st = s.seats.get(reader);
        Order o = st.order;
        Set<String> ids = new HashSet<>();
        for (Line l : o.lines) {
            Module m = s.modules.get(l.module);
            m.reserved = false;
            ids.add(m.id);
            if (l.done) {
                m.checked = false;
                if (m.ledUntil < 0 && !m.green()) status(m, null);
            }
        }
        s.expired++;
        penalize(c.penalty("expiredOrderMs"));
        st.order = create(o.shape, ids, -1);
        sendOrder(reader);
    }

    /** Tous les ordres de l'étape sont réussis : l'annonceur reçoit l'ordre de lancement. */
    private void allDone() {
        Launch l = s.launch;
        if (l == null || l.active || !(s.phase.equals("demo-guided") || s.phase.equals("playing"))) return;
        for (Seat st : s.seats.values())
            if (!st.shapes.isEmpty() || st.nextAt >= 0 || (st.order != null && !st.order.complete())) return;
        l.active = true;
        Module button = s.modules.get(l.module);
        Order o = new Order();
        o.launch = true;
        o.shape = List.of(l.holder);
        o.totalMs = s.stage == 0 ? null : c.optionalTiming("launchOrderMs"); // null : sans limite (décision du 30 nov. 2026)
        o.leftMs = o.totalMs;
        o.exclamation = exclamation(s.rng());
        o.lines.add(new Line(l.holder, l.module, Boolean.TRUE, "Faut " + button.logic.describe(button.config, Boolean.TRUE) + " !"));
        s.seats.get(l.announcer).order = o;
        sendOrder(l.announcer);
    }

    // ---------- actions des joueurs ----------

    private void action(String seat, String id, JsonObject payload) {
        Module m = s.modules.get(id);
        if (m == null || !m.seat.equals(seat) || payload == null) return; // CL-26 : pas un module de son panneau
        Seat st = s.seats.get(seat);
        // CL-06 (gel), CL-08 (après le lancement), CL-04 (répétition) : ignorée, et l'écran se recale
        if (!ACTING.contains(s.phase) || s.now < st.frozenUntil || s.now - m.touched < c.timing("repeatIgnoreMs")) {
            value(m);
            return;
        }
        var input = m.logic.parseInput(m.config, payload);
        if (input.isEmpty()) { // CL-26 : valeur fabriquée
            value(m);
            return;
        }
        m.touched = s.now;
        if (m.plate.launch()) {
            press(seat, m);
            return;
        }
        if (!m.logic.hasEffect(m.config, m.value, input.get())) { // CL-05
            value(m);
            return;
        }
        Object before = m.value;
        m.value = m.logic.apply(m.config, before, input.get());
        Object lastError = m.errorBefore;
        m.errorBefore = null;
        value(m);
        if (s.phase.equals("demo-free")) { // « Touchez à tout » : rien n'est demandé
            led(m, "ok");
            return;
        }
        for (String reader : SEATS) {
            Order o = s.seats.get(reader).order;
            if (o == null || o.launch) continue;
            for (Line l : o.lines) {
                if (l.done) continue;
                if (l.module.equals(id)) switch (m.logic.judge(m.config, l.goal, before, input.get())) {
                    case ATTEINT -> {
                        check(l, m);
                        if (o.numbered) chain(o);
                        if (o.complete()) success(reader);
                        else sendOrder(reader);
                        return;
                    }
                    case EN_COURS -> {
                        return;
                    }
                    case RATE -> {}
                }
                if (o.numbered) break; // en prod, seule l'action en cours compte : plus tôt, c'est une erreur
            }
        }
        // CL-03 : remettre la valeur d'avant une erreur, dans les 3 s, ne coûte rien
        if (lastError != null && s.now - m.errorAt <= c.timing("correctionMs") && Objects.equals(m.value, lastError)) return;
        error(st, m, before);
    }

    private void check(Line l, Module m) {
        l.done = true;
        m.checked = true;
        m.ledUntil = -1;
        status(m, "ok");
    }

    /** En prod, un module déjà à la bonne valeur est validé tout seul quand son tour arrive (REGLES.md § 4). */
    private void chain(Order o) {
        for (Line l : o.lines) {
            if (l.done) continue;
            Module m = s.modules.get(l.module);
            if (!m.logic.isSatisfied(m.config, m.value, l.goal)) return;
            check(l, m);
        }
    }

    private void error(Seat st, Module m, Object before) {
        led(m, "ko");
        if (s.stage == 0) return; // la démo : ni pénalité ni gel
        s.errors++;
        m.errorBefore = before;
        m.errorAt = s.now;
        penalize(c.penalty("errorMs"));
        st.errorTimes.removeIf(t -> s.now - t >= c.spam("windowMs"));
        st.errorTimes.add(s.now);
        if (st.errorTimes.size() >= c.spam("errors")) { // anti-matraquage
            st.errorTimes.clear();
            st.frozenUntil = s.now + c.spam("freezeMs");
            send(m.seat, GameState.obj("type", "feedback", "kind", "freeze", "message", "Trop d'erreurs : panneau figé", "ms", c.spam("freezeMs")));
        }
    }

    /** Le bouton de lancement (REGLES.md § 2). */
    private void press(String seat, Module m) {
        Launch l = s.launch;
        if (s.now < l.lockedUntil) return; // CL-12 : appuis ignorés 3 s
        if (!l.active) {
            led(m, "ko");
            if (s.stage == 0) { // CL-15
                send(seat, GameState.obj("type", "feedback", "kind", "error", "message", "Pas encore !", "ms", c.timing("ledMs")));
                return;
            }
            // CL-12, CL-13 : trop tôt, 10 s ; ne compte pas pour l'anti-matraquage
            l.lockedUntil = s.now + c.timing("launchLockMs");
            send(seat, GameState.obj("type", "feedback", "kind", "error", "message", "Pipeline cassé", "ms", c.timing("launchLockMs")));
            penalize(c.penalty("launchMs"));
            return;
        }
        m.served = true;
        m.ledUntil = -1;
        status(m, "ok");
        s.seats.get(l.announcer).order.lines.forEach(x -> x.done = true);
        sendOrder(l.announcer);
        if (s.stage > 0) s.actions++;
        for (Seat st : s.seats.values()) { // CL-08 : plus rien jusqu'à l'étape suivante
            st.order = null;
            st.shapes.clear();
            st.nextAt = -1;
        }
        if (s.stage == c.lastStage()) {
            finish(true);
            return;
        }
        boolean demo = s.stage == 0;
        prepare(s.stage + 1);
        s.phaseLeft = c.timing(demo ? "launchCountdownMs" : "transitionMs");
        phase(demo ? "countdown" : "transition");
    }

    private void finish(boolean delivered) {
        s.delivered = delivered;
        s.launch = null;
        for (Seat st : s.seats.values()) {
            st.order = null;
            st.nextAt = -1;
        }
        phase("finished");
        all(s.result());
    }

    // ---------- messages ----------

    private void penalize(int ms) {
        s.penalties += ms;
        progress();
    }

    private void progress() {
        all(GameState.typed("progress", s.progressJson()));
    }

    /** Vert ou orange pendant ledMs, puis vert si le module est validé, éteint sinon (tic). */
    private void led(Module m, String st) {
        status(m, st);
        m.ledUntil = s.now + c.timing("ledMs");
    }

    private void status(Module m, String st) {
        send(m.seat, GameState.obj("type", "status", "module", m.id, "status", st));
    }

    /** La valeur du module, renvoyée après chaque action (convention de L5) ; rien pour un module sans valeur. */
    private void value(Module m) {
        JsonValue v = m.valueJson();
        if (v != JsonValue.NULL) send(m.seat, GameState.obj("type", "value", "module", m.id, "value", v));
    }

    private void sendOrder(String reader) {
        JsonObject o = s.orderJson(reader);
        if (o != null) send(reader, GameState.typed("order", o));
    }

    private void all(JsonObject message) {
        for (String seat : SEATS) send(seat, message);
    }

    private void send(String seat, JsonObject message) {
        out.add(new Outgoing(seat, message));
    }

    /** Texte saisi : sans espaces autour, coupé à max caractères ; null s'il est vide. */
    private static String cut(String text, int max) {
        String t = text.strip();
        return t.isEmpty() ? null : t.substring(0, Math.min(max, t.length()));
    }
}
