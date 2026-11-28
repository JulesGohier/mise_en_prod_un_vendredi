package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import jakarta.json.JsonObject;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Maintien (04) : {@code completed: true} ; lâché avant la fin, rien. */
class MaintienTest extends LogiqueTest<Commande, Void, Boolean, Boolean> {

    @Override ComponentLogic<Commande, Void, Boolean, Boolean> logique() { return Geste.MAINTIEN; }

    @Override List<JsonObject> gagnant(Commande c, Void v, Boolean but) { return List.of(p("completed", true)); }

    @Override List<JsonObject> invalides(Commande c) {
        return List.of(p("completed", "true"), p("completed", 1), p("progress", 0.5));
    }

    @Override boolean garde(Commande c) { return false; }

    @Test
    void lacheAvantLaFinNeFaitRien() {
        Commande c = config("Ctrl+Z");
        Boolean i = logique().parseInput(c, p("completed", false, "progress", 0.6)).orElseThrow();
        assertFalse(logique().hasEffect(c, null, i));
        assertEquals(Verdict.EN_COURS, logique().judge(c, true, null, i));
    }
}
