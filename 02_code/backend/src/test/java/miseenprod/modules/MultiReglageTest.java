package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;

/** Multi-réglage (20, 27) : tous les niveaux ou toutes les cases ; un réglage en chemin, ni coche ni erreur. */
class MultiReglageTest extends LogiqueTest<MultiReglage.Config, List<Integer>, List<Integer>, List<Integer>> {

    final MultiReglage logique = new MultiReglage();

    @Override ComponentLogic<MultiReglage.Config, List<Integer>, List<Integer>, List<Integer>> logique() { return logique; }

    @Override List<JsonObject> gagnant(MultiReglage.Config c, List<Integer> v, List<Integer> but) {
        return List.of(p(c.matrice() ? "cells" : "levels", logique.valueJson(c, but)));
    }

    @Override List<JsonObject> invalides(MultiReglage.Config c) {
        int n = c.noms().size();
        if (c.matrice()) return List.of(p("cells", Json.createArrayBuilder(Collections.nCopies(n, 1)).build()),
                p("cells", Json.createArrayBuilder(Collections.nCopies(n - 1, true)).build()));
        return List.of(p("levels", Json.createArrayBuilder(Collections.nCopies(n, c.max() + 1)).build()),
                p("levels", Json.createArrayBuilder(Collections.nCopies(n, -1)).build()),
                p("levels", Json.createArrayBuilder(Collections.nCopies(n - 1, 0)).build()));
    }

    @Test
    void mixageTousLesCurseursChangent() {
        MultiReglage.Config c = config("ambiance open space"); // clim, zik, râles ; de 0 à 10
        assertEquals("régler l'ambiance open space sur clim 3, zik 5, râles 2", logique.describe(c, List.of(3, 5, 2)));
        for (int s = 0; s < GRAINES; s++) {
            Random rng = new Random(s);
            List<Integer> v = logique.initialValue(c, rng), but = logique.randomGoal(c, v, rng);
            for (int i = 0; i < 3; i++) assertNotEquals(v.get(i), but.get(i));
        }
        assertEquals(Verdict.EN_COURS, logique.judge(c, List.of(3, 5, 2), List.of(0, 0, 0), List.of(3, 0, 0)));
    }

    @Test
    void matriceDeuxOuTroisCasesDepartEteint() {
        MultiReglage.Config c = config("planning d'astreinte"); // 2 lignes de 4 : A1 à D1, puis A2 à D2
        assertEquals(Collections.nCopies(8, 0), logique.initialValue(c, new Random(0)));
        assertEquals("n'allumer que A1 et C2 sur le planning d'astreinte", logique.describe(c, List.of(1, 0, 0, 0, 0, 0, 1, 0)));
        for (int s = 0; s < GRAINES; s++) {
            Random rng = new Random(s);
            int allumees = logique.randomGoal(c, logique.initialValue(c, rng), rng).stream().mapToInt(Integer::intValue).sum();
            assertTrue(allumees == 2 || allumees == 3, "cases allumées : " + allumees);
        }
    }
}
