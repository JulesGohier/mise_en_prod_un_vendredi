package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.List;
import java.util.Random;
import miseenprod.modules.Choix.Pose;
import org.junit.jupiter.api.Test;

/** Choix (13, 25, 28-31) : l'option, la diode, le port, le fil, la disquette ou la direction demandés. */
class ChoixTest extends LogiqueTest<Choix.Config, List<Integer>, Pose, Pose> {

    final Choix logique = new Choix();

    @Override ComponentLogic<Choix.Config, List<Integer>, Pose, Pose> logique() { return logique; }

    @Override List<JsonObject> gagnant(Choix.Config c, List<Integer> v, Pose but) {
        List<String> n = c.noms();
        JsonValue apres = logique.valueJson(c, logique.apply(c, v, but));
        return List.of(switch (c.commande().component()) {
            case "MpSelecteur" -> p("index", but.option(), "option", n.get(but.option()));
            case "MpCable" -> p("port", but.option(), "label", n.get(but.option()), "value", n.get(but.option()));
            case "MpDisquette" -> p("index", but.option(), "label", n.get(but.option()));
            case "MpFils" -> p("index", but.place(), "name", n.get(but.place()), "cut", apres);
            case "MpDiodes" -> p("index", but.place(), "state", n.get(but.option()), "states", apres);
            default -> p("direction", n.get(but.option()));
        });
    }

    @Override List<JsonObject> invalides(Choix.Config c) {
        String premier = c.noms().get(0);
        return switch (c.commande().component()) {
            case "MpSelecteur" -> List.of(p("index", 0, "option", "nope"), p("index", 99, "option", premier), p("index", "0", "option", premier));
            case "MpCable" -> List.of(p("port", 0, "label", "nope"), p("port", 99, "label", premier), p("port", -2));
            case "MpDisquette" -> List.of(p("index", 0, "label", "nope"), p("index", 99, "label", premier), p("index", -2));
            case "MpFils" -> List.of(p("index", 0, "name", "nope"), p("index", 99, "name", premier), p("index", -1, "name", premier));
            case "MpDiodes" -> List.of(p("index", 0, "state", "violette"), p("index", 99, "state", premier), p("index", -1, "state", premier));
            default -> List.of(p("direction", "diagonale"), p("direction", 0));
        };
    }

    /** Le manche revient au centre : la direction se redonne à chaque ordre. */
    @Override boolean garde(Choix.Config c) { return !c.commande().component().equals("MpJoystick"); }

    @Test
    void cableDebrancheNiCocheNiErreur() {
        Choix.Config c = config("câble réseau"); // ports 80, 443, 22, 8080
        Pose but = new Pose(0, 1);
        assertEquals("brancher le câble réseau sur le port 443", logique.describe(c, but));
        Pose debranche = logique.parseInput(c, p("port", -1)).orElseThrow();
        assertEquals(Verdict.EN_COURS, logique.judge(c, but, List.of(2), debranche));
        assertTrue(logique.hasEffect(c, List.of(2), debranche));
        assertFalse(logique.hasEffect(c, List.of(-1), debranche));
        Pose autre = logique.parseInput(c, p("port", 2, "label", "22", "value", "22")).orElseThrow();
        assertEquals(Verdict.RATE, logique.judge(c, but, List.of(-1), autre));
    }

    @Test
    void disquetteEjecteeNiCocheNiErreur() {
        Choix.Config c = config("lecteur de sauvegarde"); // v1, v2, final_v3
        Pose but = new Pose(0, 2);
        assertEquals("insérer final_v3 dans le lecteur de sauvegarde", logique.describe(c, but));
        assertEquals(Verdict.EN_COURS, logique.judge(c, but, List.of(0), logique.parseInput(c, p("index", -1)).orElseThrow()));
        assertEquals(Verdict.RATE, logique.judge(c, but, List.of(-1), logique.parseInput(c, p("index", 1, "label", "v2")).orElseThrow()));
    }

    @Test
    void selecteurPasseParLesCransDACote() {
        Choix.Config c = config("environnement"); // dev, recette, préprod, prod
        Pose but = new Pose(0, 3);
        assertEquals("passer l'environnement en prod", logique.describe(c, but));
        Pose cran = logique.parseInput(c, p("index", 2, "option", "préprod")).orElseThrow();
        assertEquals(Verdict.EN_COURS, logique.judge(c, but, List.of(1), cran));
    }

    @Test
    void filDesigneParSonNumero() {
        Choix.Config c = config("bombe du stagiaire"); // rouge, bleu, vert, jaune
        Pose but = new Pose(1, 1);
        assertEquals("couper le fil 2 (bleu) de la bombe du stagiaire", logique.describe(c, but));
        Pose autre = logique.parseInput(c, p("index", 2, "name", "vert")).orElseThrow();
        assertEquals(Verdict.RATE, logique.judge(c, but, List.of(0, 0, 0, 0), autre));
        // un fil coupé ne revient pas : tous coupés, plus aucun but (SPEC_LOTS.md, L1)
        assertThrows(IllegalStateException.class, () -> logique.randomGoal(c, List.of(1, 1, 1, 1), new Random(0)));
    }

    @Test
    void diodeNommeeDansLaPhrase() {
        Choix.Config c = config("état des services"); // API, BDD, CDN, DNS ; éteinte, allumée
        Pose but = new Pose(1, 1);
        assertEquals("allumer le voyant BDD de l'état des services", logique.describe(c, but));
        Pose autre = logique.parseInput(c, p("index", 0, "state", "allumée")).orElseThrow();
        assertEquals(Verdict.RATE, logique.judge(c, but, List.of(0, 0, 0, 0), autre));
    }

    @Test
    void joystickMauvaiseDirection() {
        Choix.Config c = config("budget"); // up, down
        Pose but = new Pose(0, 0);
        assertEquals("augmenter le budget", logique.describe(c, but));
        assertTrue(logique.parseInput(c, p("direction", "left")).isEmpty());
        assertEquals(Verdict.RATE, logique.judge(c, but, List.of(-1), logique.parseInput(c, p("direction", "down")).orElseThrow()));
    }
}
