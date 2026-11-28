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

    /** Quotas par emprise, grille sans chevauchement, bouton chez le porteur, paires pièges groupées. */
    Set<String> panneaux(JsonObject s, Draw.Stage st, String where) {
        Map<String, Integer> quota = new HashMap<>();
        s.getJsonObject("composition").forEach((fp, logics) -> logics.asJsonObject().forEach((logic, n) -> {
            if (((JsonNumber) n).intValue() > 0) quota.put(fp + "/" + logic, ((JsonNumber) n).intValue());
        }));
        int cols = s.getInt("cols");
        int rows = s.getInt("rows");
        boolean singleCell = s.getBoolean("singleCell", false);
        List<String> labels = new ArrayList<>();
        Map<String, Integer> traps = new HashMap<>();
        int launches = 0;
        for (String seat : SEATS) {
            Map<String, Integer> lu = new HashMap<>();
            boolean[][] used = new boolean[rows][cols];
            int filled = 0;
            for (Draw.Plate p : st.panels().get(seat)) {
                JsonObject comp = COMPS.getJsonObject(p.entry().getString("component"));
                lu.merge(comp.getString("footprint") + "/" + comp.getString("logic"), 1, Integer::sum);
                labels.add(p.entry().getString("label"));
                if (p.entry().containsKey("trap")) traps.merge(p.entry().getString("trap"), 1, Integer::sum);
                if (p.launch()) {
                    launches++;
                    assertEquals(st.holder(), seat, where + " : bouton hors du porteur");
                    assertEquals(CAT.getJsonObject("launch").getJsonObject("buttons").getString(st.id()), p.entry().getString("label"), where);
                }
                String fp = singleCell ? "1" : comp.getString("footprint");
                int w = fp.equals("2x2") ? 2 : 1;
                int h = fp.equals("1") ? 1 : 2;
                for (int r = p.row() - 1; r < p.row() - 1 + h; r++)
                    for (int c = p.col() - 1; c < p.col() - 1 + w; c++) {
                        assertTrue(r >= 0 && r < rows && c >= 0 && c < cols, where + " : hors grille, " + p);
                        assertTrue(!used[r][c], where + " : chevauchement, " + p);
                        used[r][c] = true;
                        filled++;
                    }
            }
            assertEquals(quota, lu, where + ", panneau " + seat);
            assertEquals(cols * rows, filled, where + ", panneau " + seat + " : grille pas remplie");
        }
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
            int shorter = 0;
            for (List<String> o : orders) {
                if (o.size() == size - 1) shorter++;
                else assertEquals(size, o.size(), where + ", lecteur " + reader);
                if (prod) assertTrue(new HashSet<>(o).size() >= 2, where + " : un ordre de prod vise un seul joueur");
                for (String t : o) {
                    lu[(SEATS.indexOf(t) - r + 3) % 3]++;
                    onPanel.merge(t, 1, Integer::sum);
                }
            }
            // en prod, « Livrer le site » compte dans les 24 actions de l'annonceur
            int launch = prod && reader.equals(st.announcer()) ? 1 : 0;
            assertEquals(launch, shorter, where + ", lecteur " + reader);
            if (launch == 1) lu[(SEATS.indexOf(st.holder()) - r + 3) % 3]++;
            assertEquals(List.of(split.getInt("own"), split.getInt("first"), split.getInt("second")),
                    List.of(lu[0], lu[1], lu[2]), where + ", lecteur " + reader);
        }
        if (prod)
            for (String seat : SEATS)
                assertEquals(st.panels().get(seat).size(), onPanel.get(seat) + (seat.equals(st.holder()) ? 1 : 0),
                        where + " : en prod, chaque commande du panneau " + seat + " sert une fois");
    }

    @Test
    void scenarioEnTourniquet() {
        Draw d = Draw.of(CAT, ETAPES, 42);
        Map<String, Draw.Stage> byId = new HashMap<>();
        d.stages().forEach(st -> byId.put(st.id(), st));
        assertEquals(List.of(List.of("C"), List.of("A"), List.of("C"), List.of("A")), byId.get("dev").orders().get("B"));
        assertEquals(List.of(List.of("A", "B"), List.of("C", "A")), byId.get("build").orders().get("A"));
        assertEquals(List.of(List.of("C", "A"), List.of("B", "C"), List.of("A", "B")), byId.get("tests").orders().get("C"));
        Draw.Stage prod = byId.get("prod");
        List<List<String>> annonce = prod.orders().get(prod.announcer());
        List<String> dernier = new ArrayList<>(List.of(prod.announcer(), next(prod.announcer(), 1), next(prod.announcer(), 2)));
        dernier.remove(prod.holder());
        assertEquals(dernier, annonce.get(7), "dernier ordre de l'annonceur, sans le porteur");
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
