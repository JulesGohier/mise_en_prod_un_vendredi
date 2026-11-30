package miseenprod;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import miseenprod.engine.Draw;
import org.junit.jupiter.api.Test;

/** Lot L2 : le tirage respecte REGLES.md § 2 à § 4 sur 1 000 graines. */
class DrawTest {

    static final JsonObject CAT = CatalogueTest.lire("catalogue.json");
    static final JsonObject ETAPES = CatalogueTest.lire("etapes.json");
    static final JsonObject COMPS = CAT.getJsonObject("components");
    static final List<JsonObject> STAGES = ETAPES.getJsonArray("stages").getValuesAs(JsonObject.class);
    static final List<String> SEATS = Draw.SEATS;
    /** REGLES.md § 2 : qui annonce le lancement, qui a le bouton. */
    static final Map<String, List<String>> ROTATION = Map.of(
            "cahier", List.of("A", "B"), "dev", List.of("B", "C"), "build", List.of("C", "A"),
            "tests", List.of("C", "B"), "preprod", List.of("A", "C"), "prod", List.of("B", "A"));

    @Test
    void milleTirages() {
        for (long seed = 0; seed < 1000; seed++) {
            Draw d = Draw.of(CAT, ETAPES, seed);
            assertEquals(Set.copyOf(SEATS), Set.copyOf(d.roles().values()), "graine " + seed);
            assertEquals(STAGES.size(), d.stages().size());
            Set<String> previous = Set.of();
            for (int i = 0; i < STAGES.size(); i++) {
                JsonObject s = STAGES.get(i);
                Draw.Stage st = d.stages().get(i);
                String where = "graine " + seed + ", " + s.getString("id");
                assertEquals(s.getString("id"), st.id(), where);
                rotation(d, st, where);
                Set<String> labels = panneaux(s, st, where);
                assertTrue(Collections.disjoint(previous, labels), where + " : libellé repris de l'étape d'avant");
                previous = labels;
                scenario(s, st, where);
            }
        }
    }

    void rotation(Draw d, Draw.Stage st, String where) {
        assertNotEquals(st.announcer(), st.holder(), where);
        List<String> roles = ROTATION.get(st.id());
        if (roles == null) return; // démo : hors rotation
        assertEquals(d.roles().get(roles.get(0)), st.announcer(), where + " : annonceur");
        assertEquals(d.roles().get(roles.get(1)), st.holder(), where + " : porteur");
    }

    /**
     * Composition par geste (un geste au plus gestureMax fois par panneau, autant de commandes sur chacun, le bouton de
     * lancement en plus chez son porteur et hors variété), 1 case par plaque dans la grille de l'étape (5 × 4) sans
     * chevauchement, paires pièges entières.
     */
    Set<String> panneaux(JsonObject s, Draw.Stage st, String where) {
        Map<String, Integer> composition = new HashMap<>();
        s.getJsonObject("composition").forEach((g, n) -> composition.put(g, ((JsonNumber) n).intValue()));
        int max = s.getInt("gestureMax");
        int taille = composition.values().stream().mapToInt(Integer::intValue).sum() / 3;
        Map<String, Integer> equipe = new HashMap<>();
        List<String> labels = new ArrayList<>();
        Map<String, Integer> traps = new HashMap<>();
        int launches = 0;
        for (String seat : SEATS) {
            Map<String, Integer> gestes = new HashMap<>();
            int rows = s.getInt("rows"), cols = s.getInt("cols");
            boolean[][] used = new boolean[rows][cols];
            for (Draw.Plate p : st.panels().get(seat)) {
                JsonObject comp = COMPS.getJsonObject(p.entry().getString("component"));
                if (!p.launch()) { // le bouton de lancement ne compte pas dans la variété (30 nov. 2026, soir)
                    gestes.merge(comp.getString("gesture"), 1, Integer::sum);
                    equipe.merge(comp.getString("gesture"), 1, Integer::sum);
                }
                labels.add(p.entry().getString("label"));
                if (p.entry().containsKey("trap")) traps.merge(p.entry().getString("trap"), 1, Integer::sum);
                if (p.launch()) {
                    launches++;
                    assertEquals(st.holder(), seat, where + " : bouton hors du porteur");
                    assertEquals(CAT.getJsonObject("launch").getJsonObject("buttons").getString(st.id()), p.entry().getString("label"), where);
                }
                // grille fixe (REGLES.md § 3) : 1 case par plaque, quelle que soit l'emprise ; les autres restent vides
                assertTrue(p.row() >= 1 && p.row() <= rows && p.col() >= 1 && p.col() <= cols, where + " : hors du " + cols + " × " + rows + ", " + p);
                assertTrue(!used[p.row() - 1][p.col() - 1], where + " : chevauchement, " + p);
                used[p.row() - 1][p.col() - 1] = true;
            }
            assertEquals(taille + (seat.equals(st.holder()) ? 1 : 0), st.panels().get(seat).size(), where + ", panneau " + seat);
            gestes.forEach((g, n) -> assertTrue(n <= max, where + ", panneau " + seat + " : " + n + " fois " + g));
        }
        assertEquals(composition, equipe, where);
        assertEquals(1, launches, where);
        Set<String> unique = new HashSet<>(labels);
        assertEquals(labels.size(), unique.size(), where + " : libellé en double");
        assertEquals(s.getInt("trapPairs"), traps.size(), where + " : paires pièges");
        traps.forEach((t, n) -> assertEquals(2, n, where + " : paire " + t + " séparée"));
        return unique;
    }

    /** Répartition de REGLES.md § 4 : chaque lecteur lit own/first/second, tout sert en prod. */
    void scenario(JsonObject s, Draw.Stage st, String where) {
        int size = s.getInt("actionsPerOrder");
        JsonObject split = s.getJsonObject("split");
        boolean prod = st.id().equals("prod");
        Map<String, Integer> onPanel = new HashMap<>();
        for (int r = 0; r < 3; r++) {
            String reader = SEATS.get(r);
            List<List<String>> orders = st.orders().get(reader);
            assertEquals(s.getInt("ordersPerPlayer"), orders.size(), where + ", lecteur " + reader);
            int[] lu = new int[3];
            for (List<String> o : orders) {
                assertEquals(size, o.size(), where + ", lecteur " + reader);
                if (prod) assertTrue(new HashSet<>(o).size() >= 2, where + " : un ordre de prod vise un seul joueur");
                for (String t : o) {
                    lu[(SEATS.indexOf(t) - r + 3) % 3]++;
                    onPanel.merge(t, 1, Integer::sum);
                }
            }
            assertEquals(List.of(split.getInt("own"), split.getInt("first"), split.getInt("second")),
                    List.of(lu[0], lu[1], lu[2]), where + ", lecteur " + reader);
        }
        if (prod)
            for (String seat : SEATS)
                assertEquals(st.panels().get(seat).size(), onPanel.get(seat) + (seat.equals(st.holder()) ? 1 : 0),
                        where + " : en prod, chaque commande du panneau " + seat + " sert une fois, le lancement en plus");
    }

    @Test
    void scenarioEnTourniquet() {
        Draw d = Draw.of(CAT, ETAPES, 42);
        Map<String, Draw.Stage> byId = new HashMap<>();
        d.stages().forEach(st -> byId.put(st.id(), st));
        assertEquals(List.of(List.of("C"), List.of("A"), List.of("C"), List.of("A")), byId.get("dev").orders().get("B"));
        assertEquals(List.of(List.of("A", "B"), List.of("C", "A")), byId.get("build").orders().get("A"));
        assertEquals(List.of(List.of("C", "A"), List.of("B", "C"), List.of("A", "B")), byId.get("tests").orders().get("C"));
        // « Livrer le site » n'est plus dans les ordres (30 nov. 2026, soir) : le dernier ordre de l'annonceur est entier
        Draw.Stage prod = byId.get("prod");
        List<List<String>> annonce = prod.orders().get(prod.announcer());
        assertEquals(List.of(prod.announcer(), next(prod.announcer(), 1), next(prod.announcer(), 2)), annonce.get(annonce.size() - 1));
    }

    static String next(String seat, int k) {
        return SEATS.get((SEATS.indexOf(seat) + k) % 3);
    }

    @Test
    void memeGraineMemeTirage() {
        assertEquals(Draw.of(CAT, ETAPES, 7), Draw.of(CAT, ETAPES, 7));
        assertNotEquals(Draw.of(CAT, ETAPES, 7), Draw.of(CAT, ETAPES, 8));
    }
}
