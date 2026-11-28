package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import jakarta.json.JsonObject;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Bascule (06, 07, 09, 10) : la position demandée. */
class BasculeTest extends LogiqueTest<Bascule.Config, Boolean, Boolean, Boolean> {

    final Bascule logique = new Bascule();

    @Override ComponentLogic<Bascule.Config, Boolean, Boolean, Boolean> logique() { return logique; }

    @Override List<JsonObject> gagnant(Bascule.Config c, Boolean v, Boolean but) { return List.of(p(c.cle(), but)); }

    @Override List<JsonObject> invalides(Bascule.Config c) {
        return List.of(p(c.cle(), "true"), p(c.cle(), 1), p(c.cle().equals("on") ? "checked" : "on", true));
    }

    @Test
    void cleParComposant() { // { on } (06, 07), { checked } (09), { unlocked } (10)
        assertEquals(Optional.of(true), logique.parseInput(config("Wi-Fi"), p("on", true)));
        assertEquals(Optional.of(true), logique.parseInput(config("pare-feu"), p("on", true)));
        assertEquals(Optional.of(true), logique.parseInput(config("cookies"), p("checked", true)));
        assertEquals(Optional.of(false), logique.parseInput(config("prod"), p("unlocked", false)));
        assertEquals(Optional.empty(), logique.parseInput(config("prod"), p("on", true)));
    }

    @Test
    void mauvaisePositionEstUneErreur() {
        Bascule.Config c = config("pare-feu");
        assertEquals("activer le pare-feu", logique.describe(c, true));
        assertEquals("désactiver le pare-feu", logique.describe(c, false));
        assertEquals(Verdict.RATE, logique.judge(c, true, true, false));
        assertFalse(logique.hasEffect(c, true, true)); // CL-05
    }
}
