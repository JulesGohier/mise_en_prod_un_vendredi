package miseenprod.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonArrayBuilder;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.Collections;
import java.util.List;
import java.util.SplittableRandom;
import java.util.Set;
import java.util.stream.Stream;
import miseenprod.engine.GameEvent.Abort;
import miseenprod.engine.GameEvent.Join;
import miseenprod.engine.GameEvent.OpenDemo;
import miseenprod.engine.GameEvent.Pause;
import miseenprod.engine.GameEvent.Penalty;
import miseenprod.engine.GameEvent.Resume;
import miseenprod.engine.GameEvent.Tick;
import miseenprod.engine.GameEvent.Validate;
import miseenprod.engine.GameState.Line;
import miseenprod.engine.GameState.Module;
import org.junit.jupiter.api.Test;

/** Lot L6 : les cas limites CL-01 à CL-15 (REGLES.md § 5) et les décisions du 29 nov. 2026. */
class EngineTest {

    static final GameConfig C = Partie.CONFIG;
    static final int TICK = Partie.TICK;
    static final int ERROR = C.penalty("errorMs"), EXPIRED = C.penalty("expiredOrderMs"), LAUNCH = C.penalty("launchMs");

    /** Le geste qui met une bascule sur v (même sur sa valeur du moment). */
    static JsonObject set(Partie p, Module m, boolean v) {
        return p.win(p.s.modules.get(m.id), v);
    }

    static Object value(Partie p, Module m) {
        return p.s.modules.get(m.id).value;
    }

    @Test
    void cl01ActionRecueAvantLeTicDExpiration() {
        Partie p = Partie.stage1(1, Partie.MINUTEE);
        p.until(x -> x.order("A").leftMs <= TICK, 200);
        Line a = p.order("A").lines.get(0);
        Partie late = p.fork();

        p.solve(a);
        assertTrue(p.order("A").complete());
        p.tick(1);
        assertEquals(2, p.s.expired); // B et C, pas A
        assertEquals(2 * EXPIRED, p.s.penalties);

        late.tick(1);
        assertEquals(3, late.s.expired);
        late.solve(a); // son module n'est plus visé : erreur
        assertEquals(1, late.s.errors);
    }

    @Test
    void cl02OrdreExpireAMoitieFait() {
        Partie p = Partie.demo(2, Partie.MINUTEE);
        p.robots(x -> x.s.stage == 3 && x.s.phase.equals("playing"), t -> false, 20_000);
        Line first = p.order("A").lines.get(0);
        Module m = p.module(first);
        while (!p.order("A").lines.get(0).done) { // relier et collecteurs : plusieurs gestes
            p.solve(p.order("A").lines.get(0));
            p.tick(3);
        }
        Object v = value(p, m);
        int pen = p.s.penalties, actions = p.s.actions, done = p.s.done, exp = p.s.expired;
        p.until(x -> x.s.expired > exp, 400);

        assertEquals(pen + (p.s.expired - exp) * EXPIRED, p.s.penalties);
        assertEquals(actions, p.s.actions); // les actions cochées ne comptent pas
        assertEquals(done, p.s.done);
        assertEquals(v, value(p, m)); // le module garde sa valeur
        assertFalse(p.s.modules.get(m.id).green()); // décision du 29 nov. : le voyant s'éteint
        assertTrue(p.got(m.seat, "status").stream().anyMatch(s -> s.getString("module").equals(m.id) && s.isNull("status")));
        assertTrue(p.order("A").lines.stream().noneMatch(l -> l.done)); // un nouvel ordre, de même forme
        assertEquals(2, p.order("A").lines.size());
    }

    @Test
    void cl03RetourSurLAncienneValeurEtDroitDeCorriger() {
        Partie p = null;
        String reader = null;
        for (long seed = 0; reader == null; seed++) { // une étape 1 où un ordre vise une bascule
            p = Partie.stage1(seed);
            for (String r : Draw.SEATS)
                if (reader == null && p.module(p.order(r).lines.get(0)).logic.logic().equals("bascule")) reader = r;
        }
        Line l = p.order(reader).lines.get(0);
        Module m = p.module(l);
        boolean start = (Boolean) m.value;
        p.solve(l);
        p.tick(3);
        p.act(m, set(p, m, start)); // retour après une action cochée : erreur, l'action reste acquise
        assertEquals(1, p.s.errors);
        assertEquals(ERROR, p.s.penalties);
        assertTrue(p.order(reader).complete());
        p.tick(3);
        p.act(m, set(p, m, !start)); // remis sur la valeur d'avant l'erreur, dans les 3 s : gratuit
        assertEquals(1, p.s.errors);
        assertEquals(ERROR, p.s.penalties);
    }

    @Test
    void cl03CorrigerApresTroisSecondesCoute() {
        Partie p = Partie.stage1(3);
        Module m = p.free("A", "bascule");
        boolean v = (Boolean) m.value;
        p.act(m, set(p, m, !v));
        p.tick(C.timing("correctionMs") / TICK + 1);
        p.act(m, set(p, m, v));
        assertEquals(2, p.s.errors);
        assertEquals(2 * ERROR, p.s.penalties);
    }

    @Test
    void cl04RepetitionsIgnorees300ms() {
        Partie p = Partie.stage1(4);
        Module m = p.free("A", "bascule"); // décision du 29 nov. : tous les modules, bascules comprises
        boolean v = (Boolean) m.value;
        p.act(m, set(p, m, !v));
        p.act(m, set(p, m, v)); // double clic : ignoré, l'écran se recale
        assertEquals(!v, value(p, m));
        assertEquals(1, p.s.errors);
        assertEquals(1, p.got("A", "value").size());
        assertTrue(p.got("A", "status").isEmpty());

        Module b = p.free("appui"); // un seul « appuyer » par panneau (30 nov. 2026), parfois pris par un ordre
        p.act(b, p.win(b, true));
        p.act(b, p.win(b, true));
        assertEquals(2, p.s.errors);
        p.tick(C.timing("repeatIgnoreMs") / TICK);
        p.act(b, p.win(b, true)); // 300 ms plus tard : de nouveau pris en compte
        assertEquals(3, p.s.errors);
    }

    @Test
    void cl05ReglageSurSaValeurDuMoment() {
        Partie p = Partie.stage1(5);
        Module m = p.free("A", "bascule");
        p.act(m, set(p, m, (Boolean) m.value));
        assertEquals(0, p.s.errors);
        assertEquals(0, p.s.penalties);
        assertTrue(p.got("A", "status").isEmpty());
    }

    @Test
    void cl06ActionPendantLeGel() {
        Partie p = Partie.stage1(6);
        Module b = p.free("appui"); // un seul « appuyer » par panneau (30 nov. 2026), parfois pris par un ordre
        String seat = b.seat;
        List<Outgoing> third = List.of();
        for (int i = 0; i < C.spam("errors"); i++) {
            third = p.act(b, p.win(b, true));
            p.tick(C.timing("repeatIgnoreMs") / TICK);
        }
        assertTrue(third.stream().anyMatch(o -> o.seat().equals(seat) && o.message().getString("type").equals("feedback")
                && o.message().getString("kind").equals("freeze")));
        Module m = p.free(seat, "bascule");
        Object v = m.value;
        p.act(m, set(p, m, !(Boolean) v)); // pendant le gel : ignorée, la valeur ne change pas
        assertEquals(v, value(p, m));
        assertEquals(3, p.s.errors);
        p.tick(C.spam("freezeMs") / TICK);
        p.act(m, set(p, m, !(Boolean) v));
        assertEquals(!(Boolean) v, value(p, m));
        assertEquals(4, p.s.errors);
    }

    // CL-07 : Partie.invariants(), vérifié à chaque tic par les robots (RobotsTest), réserve de la prod comprise.

    @Test
    void cl08ActionApresLeLancement() {
        Partie p = Partie.demo(8);
        p.robots(x -> x.s.phase.equals("transition"), t -> false, 20_000);
        int errors = p.s.errors, pen = p.s.penalties;
        // n'importe quelle commande de A (un panneau n'a plus forcément de bascule, 30 nov. 2026), menée vers un but
        Module m = p.s.modules.values().stream().filter(x -> x.seat.equals("A") && !x.plate.launch()).findFirst().orElseThrow();
        Object v = m.value;
        p.act(m, p.win(m, m.logic.randomGoal(m.config, m.value, new SplittableRandom(8))));
        assertEquals(v, value(p, m));
        assertEquals(errors, p.s.errors);
        assertEquals(pen, p.s.penalties);
    }

    @Test
    void cl09LimiteAtteintePendantUnOrdre() {
        Partie p = Partie.stage1(9);
        p.until(x -> x.s.phase.equals("finished"), C.timing("limitMs") / TICK + 1);
        JsonObject r = p.s.result();
        assertFalse(r.getBoolean("delivered"));
        assertEquals(C.timing("limitMs"), r.getInt("timeMs"));
        assertEquals(r.getInt("timeMs") + r.getInt("penaltyMs"), r.getInt("finalMs"));
        assertEquals(0, r.getInt("actions")); // seuls les ordres réussis et les lancements comptent
        assertEquals(0, r.getInt("expired")); // sans limite par ordre (30 nov. 2026), rien n'expire
        for (String seat : Draw.SEATS) assertEquals(List.of(r), p.got(seat, "result"));

        p.send(new Validate()); // l'arbitre valide : place à l'équipe suivante
        assertEquals("lobby", p.s.phase);
        assertTrue(p.s.names.isEmpty());
        assertNull(p.s.team);
    }

    @Test
    void cl10LivrerLeSiteAuDernierDixieme() {
        Partie p = Partie.demo(10);
        p.robots(x -> x.s.stage == Partie.LAST && x.s.launch.active, t -> false, 50_000);
        p.s.chrono = C.timing("limitMs") - TICK; // l'appui arrive juste avant le tic de 12:00
        Module button = p.button();
        Partie late = p.fork();

        p.press();
        assertTrue(p.s.result().getBoolean("delivered"));

        late.tick(1);
        late.act(button, GameState.obj("hits", 1)); // après la fin : ignoré
        assertFalse(late.s.result().getBoolean("delivered"));
    }

    @Test
    void cl11DeuxJoueursAuMemeInstant() {
        Partie p = Partie.stage1(11);
        p.solve(p.order("A").lines.get(0));
        p.solve(p.order("B").lines.get(0));
        assertTrue(p.order("A").complete());
        assertTrue(p.order("B").complete());
        assertEquals(2, p.s.done);
    }

    @Test
    void cl12BoutonDeLancementAvantSonOrdre() {
        Partie p = Partie.stage1(12);
        String holder = p.button().seat, text = p.order("A").lines.get(0).text;
        p.press();
        assertEquals(LAUNCH, p.s.penalties);
        assertEquals("Pipeline cassé", p.got(holder, "feedback").get(0).getString("message"));
        for (int i = 0; i < 3; i++) { // ignorés 3 s, et hors de l'anti-matraquage
            p.tick(C.timing("repeatIgnoreMs") / TICK);
            assertTrue(p.press().isEmpty());
        }
        assertEquals(LAUNCH, p.s.penalties);
        assertEquals(0, p.s.errors);
        assertEquals(0, p.s.seats.get(holder).frozenUntil);
        assertEquals(text, p.order("A").lines.get(0).text); // aucun ordre perdu
        p.tick(C.timing("launchLockMs") / TICK);
        p.press();
        assertEquals(2 * LAUNCH, p.s.penalties);
    }

    @Test
    void cl13AppuiJusteAvantLaReussiteDuDernierOrdre() {
        Partie p = Partie.demo(13);
        p.send(new GameEvent.SkipToLaunch());
        p.press();
        // tout est fait, sauf le dernier ordre de C
        p.robots(x -> x.s.phase.equals("playing") && x.s.seats.values().stream().allMatch(st -> st.shapes.isEmpty() && st.nextAt < 0)
                        && x.order("A").complete() && x.order("B").complete() && !x.order("C").complete(),
                t -> t.reader().equals("C") && !t.launch() && p.s.seats.get("C").shapes.isEmpty(), 5_000);
        int pen = p.s.penalties;
        p.press();
        p.solve(p.order("C").lines.get(0));
        assertEquals(pen + LAUNCH, p.s.penalties); // trop tôt : l'ordre d'arrivée tranche
        p.until(x -> x.s.launch.active, 20);
        p.tick(C.timing("launchLockMs") / TICK);
        p.press();
        assertEquals("transition", p.s.phase);
        assertEquals(pen + LAUNCH, p.s.penalties);
    }


    @Test
    void cl14OrdreDeLancementExpire() {
        Partie p = Partie.stage1(14, Partie.MINUTEE);
        p.robots(x -> x.s.launch.active, Partie.Todo::launch, 5_000);
        String announcer = p.s.launch.announcer;
        int pen = p.s.penalties, now = p.s.now;
        p.until(x -> x.s.penalties > pen, 200);
        assertEquals(Partie.MINUTEE.timing("launchOrderMs"), p.s.now - now);
        assertEquals(pen + LAUNCH, p.s.penalties);
        assertEquals(Partie.MINUTEE.timing("launchOrderMs"), p.order(announcer).leftMs); // le même ordre repart avec 15 s
        assertEquals(Partie.MINUTEE.timing("launchOrderMs"), p.got(announcer, "order").get(0).getInt("remainingMs"));
        assertEquals(0, p.s.expired); // décision du 29 nov. : pas compté parmi les ordres expirés
        assertTrue(p.s.launch.active);
    }

    @Test
    void sansLimiteParOrdreNiPourLeLancement() { // décision du 30 nov. 2026 : orderMs et launchOrderMs à null
        Partie p = Partie.stage1(30);
        for (String seat : Draw.SEATS) {
            assertNull(p.order(seat).totalMs);
            assertTrue(p.got(seat, "order").isEmpty() || p.got(seat, "order").get(0).isNull("remainingMs"));
        }
        p.tick(120_000 / TICK);
        assertEquals(0, p.s.expired);
        assertEquals(0, p.s.penalties);
        p.robots(x -> x.s.launch.active, Partie.Todo::launch, 5_000);
        String announcer = p.s.launch.announcer;
        assertNull(p.order(announcer).totalMs);
        int pen = p.s.penalties;
        p.tick(60_000 / TICK);
        assertEquals(pen, p.s.penalties);
        assertTrue(p.s.launch.active);
    }

    @Test
    void cl15BoutonDeLaDemoAvantSonOrdre() {
        Partie p = Partie.demo(15);
        String holder = p.button().seat;
        p.press();
        assertEquals("Pas encore !", p.got(holder, "feedback").get(0).getString("message"));
        assertEquals(0, p.s.penalties);
        assertEquals("demo-free", p.s.phase);
    }

    @Test
    void prodCommandeEpuiseeRemiseASaValeurDeDepart() {
        // la prod du 30 nov. 2026 n'a plus de fils (geste « couper ») : on lui en remet, pris à la préprod
        GameConfig avecFils = recomposer(recomposer(C, Partie.LAST - 1, "couper", "diriger"), Partie.LAST, "enchaîner", "couper");
        long seed = 0;
        while (Draw.of(avecFils.catalogue(), avecFils.etapes(), seed).stages().get(Partie.LAST).panels().values().stream()
                .flatMap(List::stream).noneMatch(pl -> pl.entry().getString("component").equals("MpFils"))) seed++;
        Partie p = Partie.demo(seed, avecFils);
        p.robots(x -> x.s.stage == Partie.LAST, t -> false, 50_000); // transition vers la prod
        List<Module> fils = p.s.modules.values().stream().filter(m -> m.plate.entry().getString("component").equals("MpFils")).toList();
        for (Module m : fils) m.value = Collections.nCopies(((List<?>) m.value).size(), 1); // tous coupés, par erreur

        p.robots(x -> x.s.phase.equals("finished"), t -> false, 50_000);
        assertTrue(p.s.result().getBoolean("delivered"));
        for (Module m : fils)
            assertTrue(p.sent.stream().anyMatch(o -> o.message().getString("type").equals("value") && o.message().getString("module").equals(m.id)
                    && o.message().getJsonArray("value").stream().allMatch(JsonValue.FALSE::equals)), m.id + " remis à neuf");
    }

    /** La même config, où l'étape {@code stage} a le geste {@code par} à la place de {@code geste}, en même nombre. */
    private static GameConfig recomposer(GameConfig c, int stage, String geste, String par) {
        JsonObject s = c.stage(stage);
        JsonObject comp = s.getJsonObject("composition");
        JsonObject nouvelle = Json.createObjectBuilder(comp).remove(geste).add(par, comp.getInt(geste)).build();
        JsonArrayBuilder stages = Json.createArrayBuilder();
        for (int i = 0; i <= c.lastStage(); i++)
            stages.add(i == stage ? Json.createObjectBuilder(s).add("composition", nouvelle).build() : c.stage(i));
        return new GameConfig(c.catalogue(), Json.createObjectBuilder(c.etapes()).add("stages", stages).build());
    }

    @Test
    void pauseEtReprise() {
        Partie p = Partie.stage1(16, Partie.MINUTEE);
        p.tick(10);
        int left = p.order("A").leftMs, chrono = p.s.chrono;
        p.send(new Pause());
        assertEquals("paused", p.got("A", "stage").get(0).getString("phase"));
        p.tick(50);
        p.send(new Resume());
        p.send(new Pause()); // une pause pendant la reprise garde la phase coupée
        p.send(new Resume());
        p.tick(C.timing("resumeCountdownMs") / TICK - 1);
        assertEquals("countdown", p.s.phase);
        p.tick(1);
        assertEquals("playing", p.s.phase);
        assertEquals(left, p.order("A").leftMs);
        assertEquals(chrono, p.s.chrono);
    }

    @Test
    void accueilAbandonEtPenaliteDeLArbitre() {
        Partie p = Partie.demo(17);
        p.send(new Penalty(15000, "Écran montré à un coéquipier"));
        assertEquals(0, p.s.penalties); // pas de pénalité en démo
        p = Partie.stage1(17);
        p.send(new Penalty(15000, "Écran montré à un coéquipier"));
        assertEquals(15000, p.s.penalties);

        p.solve(p.order("A").lines.get(0));
        String validated = p.order("A").lines.get(0).module;
        p.send(new Join("A")); // reconnexion : snapshot, puis les voyants déjà verts
        assertEquals("snapshot", p.last.get(0).message().getString("type"));
        assertFalse(p.last.get(0).message().containsKey("token"));
        assertTrue(p.got("A", "status").stream().anyMatch(s -> s.getString("module").equals(validated) && s.getString("status").equals("ok")));

        p.send(new Abort()); // la même équipe rejoue, avec un nouveau tirage
        assertEquals("lobby", p.s.phase);
        assertEquals(3, p.s.names.size());
        assertEquals(3, p.last.size());
        p.send(new OpenDemo(18));
        assertEquals("demo-free", p.s.phase);

        // l'équipe ne rejoue pas : abandon, puis « Nouvelle équipe » (validate à l'accueil) efface l'équipe et les prénoms
        p.send(new Abort());
        p.send(new Validate());
        assertEquals("lobby", p.s.phase);
        assertEquals(0, p.s.names.size());
        assertEquals(null, p.s.team);
        assertEquals(3, p.last.size(), "un snapshot par place, sans prénom");
        p.last.forEach(o -> assertTrue(o.message().isNull("name")));
    }

    @Test
    void lEtatRecuNeChangePas() {
        Partie p = Partie.stage1(19);
        GameState before = p.s;
        String print = before.overview(Set.of()) + "" + before.snapshot("A") + before.now;
        Engine.step(before, new Tick(), C);
        Engine.step(before, new GameEvent.Action("A", p.order("A").lines.get(0).module, p.win(p.module(p.order("A").lines.get(0)), p.order("A").lines.get(0).goal), 0), C);
        assertEquals(print, before.overview(Set.of()) + "" + before.snapshot("A") + before.now);
    }

    @Test
    void classement() {
        JsonObject fast = r(true, 500_000, 9, 3, 146), slowFewErrors = r(true, 600_000, 0, 0, 146), sameTimeMoreErrors = r(true, 500_000, 10, 0, 146);
        JsonObject notDeliveredMore = r(false, 900_000, 20, 5, 120), notDeliveredLess = r(false, 700_000, 0, 0, 100);
        assertEquals(List.of(fast, sameTimeMoreErrors, slowFewErrors, notDeliveredMore, notDeliveredLess),
                Stream.of(notDeliveredLess, slowFewErrors, notDeliveredMore, sameTimeMoreErrors, fast).sorted(Engine.RANKING).toList());
    }

    private static JsonObject r(boolean delivered, int finalMs, int errors, int expired, int actions) {
        return GameState.obj("type", "result", "delivered", delivered, "timeMs", finalMs, "penaltyMs", 0, "finalMs", finalMs,
                "errors", errors, "expired", expired, "actions", actions);
    }
}
