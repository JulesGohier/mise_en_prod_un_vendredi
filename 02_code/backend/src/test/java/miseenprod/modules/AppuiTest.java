package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Appui (01-03) : un appui pendant que l'ordre est actif, à refaire à chaque ordre. */
class AppuiTest extends LogiqueTest<Commande, Void, Boolean, Boolean> {

    @Override ComponentLogic<Commande, Void, Boolean, Boolean> logique() { return Geste.APPUI; }

    @Override List<JsonObject> gagnant(Commande c, Void v, Boolean but) {
        return List.of(c.component().equals("MpChampignon") ? p("hits", 3) : p("pressed", true, "ms", 140));
    }

    @Override List<JsonObject> invalides(Commande c) {
        return List.of(p("pressed", false), p("pressed", "true"), p("hits", 0), p("hits", 1.5), p("hits", "2"));
    }

    @Override boolean garde(Commande c) { return false; }

    @Test
    void boutonDeLancement() { // entrée fabriquée par Draw (L2) : pas de phrase, le libellé en tient lieu
        Commande c = logique().config(p("component", "MpChampignon", "label", "Livrer le site",
                "props", Json.createObjectBuilder().add("color", "var(--mp-launch)").build()));
        assertEquals("livrer le site", logique().describe(c, true));
        assertEquals(Verdict.ATTEINT, logique().judge(c, true, null, logique().parseInput(c, p("hits", 1)).orElseThrow()));
    }
}
