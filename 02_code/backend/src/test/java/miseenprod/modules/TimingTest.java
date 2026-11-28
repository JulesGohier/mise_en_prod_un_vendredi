package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import jakarta.json.JsonObject;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Timing (23) : {@code hit: true} ; aiguille arrêtée hors de la zone, rien. */
class TimingTest extends LogiqueTest<Commande, Void, Boolean, Boolean> {

    @Override ComponentLogic<Commande, Void, Boolean, Boolean> logique() { return Geste.TIMING; }

    @Override List<JsonObject> gagnant(Commande c, Void v, Boolean but) { return List.of(p("hit", true, "angle", 3.5)); }

    @Override List<JsonObject> invalides(Commande c) { return List.of(p("hit", "true"), p("angle", 3)); }

    @Override boolean garde(Commande c) { return false; }

    @Test
    void arreteeHorsDeLaZoneNeFaitRien() {
        Commande c = config("jauge de motivation");
        Boolean i = logique().parseInput(c, p("hit", false, "angle", 40)).orElseThrow();
        assertFalse(logique().hasEffect(c, null, i));
        assertEquals(Verdict.EN_COURS, logique().judge(c, true, null, i));
    }
}
