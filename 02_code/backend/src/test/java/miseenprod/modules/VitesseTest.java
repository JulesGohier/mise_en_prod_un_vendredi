package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import jakarta.json.JsonObject;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Vitesse (33, 36) : le bon badge dans la fourchette ; la dynamo tenue dans la zone. */
class VitesseTest extends LogiqueTest<Vitesse.Config, Void, Integer, Integer> {

    final Vitesse logique = new Vitesse();

    @Override ComponentLogic<Vitesse.Config, Void, Integer, Integer> logique() { return logique; }

    @Override List<JsonObject> gagnant(Vitesse.Config c, Void v, Integer but) {
        if (c.badges().isEmpty()) return List.of(p("held", true));
        return List.of(p("badge", but, "name", c.badges().get(but), "ms", (c.minMs() + c.maxMs()) / 2));
    }

    @Override List<JsonObject> invalides(Vitesse.Config c) {
        if (c.badges().isEmpty()) return List.of(p("held", false));
        String premier = c.badges().get(0);
        return List.of(p("badge", 0, "name", "nope", "ms", 500), p("badge", 99, "name", premier, "ms", 500),
                p("badge", 0, "name", premier), p("badge", 0, "name", premier, "ms", -1));
    }

    @Override boolean garde(Vitesse.Config c) { return false; }

    @Test
    void mauvaisBadgeOuMauvaiseVitesse() {
        Vitesse.Config c = config("salle des serveurs"); // CTO, STAGIAIRE, PIZZA ; de 350 à 1100 ms
        assertEquals("passer le badge CTO en salle des serveurs", logique.describe(c, 0));
        Integer autre = logique.parseInput(c, p("badge", 1, "name", "STAGIAIRE", "ms", 600)).orElseThrow();
        assertEquals(Verdict.RATE, logique.judge(c, 0, null, autre));
        Integer tropVite = logique.parseInput(c, p("badge", 0, "name", "CTO", "ms", 200)).orElseThrow();
        assertFalse(logique.hasEffect(c, null, tropVite));
        assertEquals(Verdict.EN_COURS, logique.judge(c, 0, null, tropVite));
        // trop lent, même un mauvais badge : pas lu, rien
        assertFalse(logique.hasEffect(c, null, logique.parseInput(c, p("badge", 1, "name", "STAGIAIRE", "ms", 2000)).orElseThrow()));
    }

    @Test
    void dynamo() {
        Vitesse.Config c = config("lampe de secours");
        assertEquals("tenir la lampe de secours dans la zone", logique.describe(c, 0));
    }
}
