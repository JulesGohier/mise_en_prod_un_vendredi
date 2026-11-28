package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import jakarta.json.JsonObject;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;
import miseenprod.modules.Relier.Essai;
import org.junit.jupiter.api.Test;

/** Relier (34) : chaque bon fil, ni coche ni erreur ; un fil faux, erreur ; le dernier atteint le but. */
class RelierTest extends LogiqueTest<Relier.Config, List<Integer>, Essai, Boolean> {

    final Relier logique = new Relier();

    @Override ComponentLogic<Relier.Config, List<Integer>, Essai, Boolean> logique() { return logique; }

    @Override List<JsonObject> gagnant(Relier.Config c, List<Integer> v, Boolean but) {
        return IntStream.range(0, v.size()).filter(i -> v.get(i) < 0)
                .mapToObj(i -> p("left", i, "right", c.bornes().indexOf(i), "correct", true)).toList();
    }

    @Override List<JsonObject> invalides(Relier.Config c) {
        return List.of(p("left", -1, "right", 0), p("left", 0, "right", 4), p("left", "0", "right", 0), p("left", 0));
    }

    /** Les fils restent reliés : plus aucun but après le premier. */
    @Override int ordresDeSuite(Relier.Config c) { return 1; }

    @Test
    void filFauxEstUneErreurEtResteLibre() {
        Relier.Config c = config("baie de brassage"); // bornes [2, 0, 3, 1] : la borne 0 reçoit le fil 2
        List<Integer> v = logique.initialValue(c, new Random(0));
        Essai faux = logique.parseInput(c, p("left", 0, "right", 0, "correct", true)).orElseThrow(); // correct refait par le serveur
        assertEquals(Verdict.RATE, logique.judge(c, true, v, faux));
        assertEquals(v, logique.apply(c, v, faux));
        Essai bon = logique.parseInput(c, p("left", 2, "right", 0, "correct", true)).orElseThrow();
        assertEquals(Verdict.EN_COURS, logique.judge(c, true, v, bon));
        List<Integer> apres = logique.apply(c, v, bon);
        assertEquals(List.of(-1, -1, 0, -1), apres);
        assertFalse(logique.hasEffect(c, apres, bon)); // fil déjà relié
    }

    @Test
    void toutReliePlusDeBut() {
        Relier.Config c = config("guirlande de Noël");
        assertThrows(IllegalStateException.class, () -> logique.randomGoal(c, List.of(1, 3, 0, 2), new Random(0)));
    }
}
