package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import jakarta.json.JsonObject;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Nombre (08, 12, 14, 15, 18, 19, 24) : la valeur demandée ; une autre valeur, ni coche ni erreur. */
class NombreTest extends LogiqueTest<Nombre.Config, Integer, Integer, Integer> {

    final Nombre logique = new Nombre();

    @Override ComponentLogic<Nombre.Config, Integer, Integer, Integer> logique() { return logique; }

    @Override List<JsonObject> gagnant(Nombre.Config c, Integer v, Integer but) {
        return List.of(c.bits() > 0 ? p("bits", logique.valueJson(c, but), "value", but) : p(c.cle(), but));
    }

    @Override List<JsonObject> invalides(Nombre.Config c) {
        List<JsonObject> l = new ArrayList<>(List.of(p(c.cle(), c.min() - 1), p(c.cle(), (long) c.max() + 1),
                p(c.cle(), 1.5), p(c.cle(), "3")));
        if (c.pas() > 1) l.add(p(c.cle(), c.min() + 1));
        return l;
    }

    @Test
    void valeurIntermediaireNiCocheNiErreur() {
        Nombre.Config c = config("onglets ouverts"); // compteur de 0 à 10, touches + et −
        assertEquals(Verdict.EN_COURS, logique.judge(c, 7, 4, 5));
        assertEquals(Verdict.ATTEINT, logique.judge(c, 7, 6, 7));
        assertFalse(logique.hasEffect(c, 4, 4)); // CL-05 : relâché sans changement
    }

    @Test
    void bornesEtPasDesProps() {
        Nombre.Config levier = config("version de Node"); // 8 crans : 0 à 7
        assertEquals(List.of(0, 1, 2, 3, 4, 5, 6, 7), levier.buts());
        assertEquals(Optional.of(7), logique.parseInput(levier, p("notch", 7)));
        assertEquals(Optional.empty(), logique.parseInput(levier, p("notch", 8)));
        Nombre.Config curseur = config("couverture de tests"); // pas de 5, buts écrits dans values
        assertEquals(List.of(20, 40, 60, 80, 100), curseur.buts());
        assertEquals(Optional.of(35), logique.parseInput(curseur, p("value", 35)));
        assertEquals(Optional.empty(), logique.parseInput(curseur, p("value", 33)));
        assertEquals("mettre la couverture de tests à 60 %", logique.describe(curseur, 60));
    }

    @Test
    void dipEnBits() {
        Nombre.Config masque = config("masque de sous-réseau"); // 8 bits, poids fort en premier
        assertEquals("[true,true,false,false,false,false,false,false]", logique.valueJson(masque, 192).toString());
        Nombre.Config droits = config("droits du fichier"); // 3 bits, sans values : 0 à 7
        assertEquals(8, droits.buts().size());
        assertEquals("régler les droits du fichier sur 5", logique.describe(droits, 5));
    }

    @Test
    void manivelleSansMaximum() {
        Nombre.Config c = config("ventilo de secours");
        assertEquals(List.of(1, 2, 3, 4, 5), c.buts());
        assertEquals(Optional.of(12), logique.parseInput(c, p("turns", 12)));
        assertEquals(Optional.empty(), logique.parseInput(c, p("turns", -1)));
    }
}
