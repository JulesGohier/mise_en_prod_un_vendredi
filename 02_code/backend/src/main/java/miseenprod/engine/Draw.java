package miseenprod.engine;

import jakarta.json.Json;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;

/**
 * Tirage d'une partie (lot L2) : qui tient quelle lettre de la rotation du lancement (REGLES.md § 2),
 * les panneaux de chaque étape et la place de chaque plaque (§ 3), le scénario des ordres (§ 4).
 * Pur et rejouable : tout vient de la graine et de config/ (catalogue.json, etapes.json), déjà lus.
 * Les valeurs de départ et les buts des ordres sont tirés par le moteur (L6).
 *
 * @param roles lettre du tableau de rotation (A, B, C) → place qui la tient
 * @param stages démo puis les six étapes, dans l'ordre d'etapes.json
 */
public record Draw(long seed, Map<String, String> roles, List<Stage> stages) {

    public static final List<String> SEATS = List.of("A", "B", "C");
    private static final String LAUNCH_BUCKET = "1/appui";
    private static final int ATTEMPTS = 100;

    /**
     * Une plaque : son entrée du catalogue (pour le lancement : composant, libellé et props de
     * {@code launch}) et sa case en haut à gauche, comptée à partir de 1 comme dans panel.json.
     */
    public record Plate(JsonObject entry, boolean launch, int col, int row) {}

    /**
     * @param panels les plaques de chaque place, rangées ligne par ligne
     * @param orders les ordres de chaque place lectrice, dans l'ordre : chacun liste la place qui
     *               exécute chacune de ses actions. Le lancement n'y est pas : il suit le dernier ordre.
     */
    public record Stage(String id, String announcer, String holder,
                        Map<String, List<Plate>> panels, Map<String, List<List<String>>> orders) {}

    public static Draw of(JsonObject catalogue, JsonObject etapes, long seed) {
        Random rng = new Random(seed);
        List<String> seats = new ArrayList<>(SEATS);
        Collections.shuffle(seats, rng);
        Map<String, String> roles = sorted(Map.of("A", seats.get(0), "B", seats.get(1), "C", seats.get(2)));
        List<Stage> stages = new ArrayList<>();
        Set<String> previous = Set.of();
        for (JsonObject s : etapes.getJsonArray("stages").getValuesAs(JsonObject.class)) {
            Stage stage = stage(catalogue, s, roles, previous, rng);
            stages.add(stage);
            previous = new HashSet<>();
            for (List<Plate> panel : stage.panels().values())
                for (Plate p : panel) previous.add(p.entry().getString("label"));
        }
        return new Draw(seed, roles, List.copyOf(stages));
    }

    private static Stage stage(JsonObject cat, JsonObject s, Map<String, String> roles, Set<String> previous, Random rng) {
        String announcer;
        String holder;
        if (s.isNull("launch")) { // démo : les deux rôles sont tirés hors de la rotation
            List<String> seats = new ArrayList<>(SEATS);
            Collections.shuffle(seats, rng);
            announcer = seats.get(0);
            holder = seats.get(1);
        } else {
            announcer = roles.get(s.getJsonObject("launch").getString("announcer"));
            holder = roles.get(s.getJsonObject("launch").getString("holder"));
        }
        // le hasard peut mener à une impasse (plus de place pour une plaque haute) : on retente, toujours avec la graine
        for (int i = 0; i < ATTEMPTS; i++) {
            Map<String, List<Plate>> panels = panels(cat, s, holder, previous, rng);
            if (panels != null) return new Stage(s.getString("id"), announcer, holder, panels, orders(s, announcer, holder, panels));
        }
        throw new IllegalStateException("tirage impossible pour l'étape " + s.getString("id") + " : catalogue trop court ?");
    }

    /** Les panneaux d'une étape, ou null si ce tirage-ci est une impasse. */
    private static Map<String, List<Plate>> panels(JsonObject cat, JsonObject s, String holder, Set<String> previous, Random rng) {
        String id = s.getString("id");
        JsonObject comps = cat.getJsonObject("components");
        Map<String, Integer> perSeat = new TreeMap<>(); // ordre fixe : le hasard parcourt ces maps
        s.getJsonObject("composition").forEach((fp, logics) -> logics.asJsonObject()
                .forEach((logic, n) -> perSeat.put(fp + "/" + logic, ((JsonNumber) n).intValue())));
        Map<String, Integer> need = new HashMap<>();
        perSeat.forEach((b, n) -> need.put(b, 3 * n));
        need.merge(LAUNCH_BUCKET, -1, Integer::sum); // le bouton de lancement prend une de ces places

        List<JsonObject> pool = new ArrayList<>();
        for (JsonObject e : cat.getJsonArray(id.equals("demo") ? "demo" : "commands").getValuesAs(JsonObject.class))
            if (!previous.contains(e.getString("label"))) pool.add(e);
        Collections.shuffle(pool, rng);

        // d'abord les paires pièges, entières, puis des commandes hors piège jusqu'aux quotas
        Map<String, List<JsonObject>> chosen = new TreeMap<>();
        Map<String, List<JsonObject>> pairs = new LinkedHashMap<>();
        for (JsonObject e : pool)
            if (e.containsKey("trap")) pairs.computeIfAbsent(e.getString("trap"), k -> new ArrayList<>()).add(e);
        int trapPairs = s.getInt("trapPairs");
        for (List<JsonObject> pair : pairs.values()) {
            String b = bucket(comps, pair.get(0));
            if (trapPairs == 0 || need.getOrDefault(b, 0) < 2) continue;
            chosen.computeIfAbsent(b, k -> new ArrayList<>()).addAll(pair);
            need.merge(b, -2, Integer::sum);
            trapPairs--;
        }
        for (JsonObject e : pool) {
            String b = bucket(comps, e);
            if (e.containsKey("trap") || need.getOrDefault(b, 0) == 0) continue;
            chosen.computeIfAbsent(b, k -> new ArrayList<>()).add(e);
            need.merge(b, -1, Integer::sum);
        }
        if (trapPairs > 0 || need.values().stream().anyMatch(n -> n > 0)) return null;

        JsonObject l = cat.getJsonObject("launch");
        JsonObject launch = Json.createObjectBuilder()
                .add("component", l.getString("component"))
                .add("label", l.getJsonObject("buttons").getString(id))
                .add("props", l.getJsonObject("props"))
                .build();
        // les deux membres d'une paire tombent sur un même panneau ou sur deux
        chosen.values().forEach(list -> Collections.shuffle(list, rng));
        Map<String, List<Plate>> panels = new HashMap<>();
        for (String seat : SEATS) {
            List<JsonObject> mine = new ArrayList<>();
            if (seat.equals(holder)) mine.add(launch);
            perSeat.forEach((b, n) -> {
                List<JsonObject> from = chosen.getOrDefault(b, List.of());
                int take = n - (seat.equals(holder) && b.equals(LAUNCH_BUCKET) ? 1 : 0);
                List<JsonObject> taken = from.subList(0, take);
                mine.addAll(taken);
                taken.clear();
            });
            List<Plate> placed = place(comps, s, mine, launch, rng);
            if (placed == null) return null;
            panels.put(seat, placed);
        }
        return sorted(panels);
    }

    /** Places tirées dans la grille, les plus grandes plaques d'abord ; null si l'une ne tient plus. */
    private static List<Plate> place(JsonObject comps, JsonObject s, List<JsonObject> entries, JsonObject launch, Random rng) {
        int cols = s.getInt("cols");
        int rows = s.getInt("rows");
        boolean singleCell = s.getBoolean("singleCell", false);
        boolean[][] used = new boolean[rows][cols];
        List<JsonObject> bySize = new ArrayList<>(entries);
        bySize.sort(Comparator.comparingInt(e -> -cells(singleCell ? "1" : footprint(comps, e))));
        List<Plate> plates = new ArrayList<>();
        for (JsonObject e : bySize) {
            String fp = singleCell ? "1" : footprint(comps, e);
            int w = fp.equals("2x2") ? 2 : 1;
            int h = fp.equals("1") ? 1 : 2;
            List<int[]> free = new ArrayList<>();
            for (int r = 0; r + h <= rows; r++)
                for (int c = 0; c + w <= cols; c++)
                    if (!used[r][c] && !used[r + h - 1][c] && !used[r][c + w - 1] && !used[r + h - 1][c + w - 1])
                        free.add(new int[] {c, r});
            if (free.isEmpty()) return null;
            int[] at = free.get(rng.nextInt(free.size()));
            for (int r = at[1]; r < at[1] + h; r++)
                for (int c = at[0]; c < at[0] + w; c++) used[r][c] = true;
            plates.add(new Plate(e, e == launch, at[0] + 1, at[1] + 1));
        }
        plates.sort(Comparator.comparingInt(Plate::row).thenComparingInt(Plate::col));
        return List.copyOf(plates);
    }

    /**
     * Scénario des ordres (REGLES.md § 4) : tourniquet soi, 1er coéquipier, 2e coéquipier, en sautant
     * qui n'a plus d'action, coupé en ordres de actionsPerOrder actions.
     */
    private static Map<String, List<List<String>>> orders(JsonObject s, String announcer, String holder, Map<String, List<Plate>> panels) {
        JsonObject split = s.getJsonObject("split");
        int size = s.getInt("actionsPerOrder");
        Map<String, List<List<String>>> all = new HashMap<>();
        for (int i = 0; i < 3; i++) {
            List<String> targets = List.of(SEATS.get(i), SEATS.get((i + 1) % 3), SEATS.get((i + 2) % 3));
            int[] left = {split.getInt("own"), split.getInt("first"), split.getInt("second")};
            int total = left[0] + left[1] + left[2];
            List<String> sequence = new ArrayList<>();
            for (int k = 0; sequence.size() < total; k = (k + 1) % 3)
                if (left[k] > 0) {
                    left[k]--;
                    sequence.add(targets.get(k));
                }
            List<List<String>> mine = new ArrayList<>();
            for (int a = 0; a < total; a += size) mine.add(new ArrayList<>(sequence.subList(a, a + size)));
            all.put(SEATS.get(i), mine);
        }
        // tout sert (prod) : « Livrer le site » est l'une des actions que l'annonceur lit chez le porteur
        if (s.getInt("ordersPerPlayer") * size == panels.get(holder).size()) {
            List<List<String>> mine = all.get(announcer);
            for (int k = mine.size() - 1; k >= 0; k--)
                if (mine.get(k).remove(holder)) break;
        }
        Map<String, List<List<String>>> frozen = new HashMap<>();
        all.forEach((seat, mine) -> frozen.put(seat, mine.stream().map(List::copyOf).toList()));
        return sorted(frozen);
    }

    /** Rangées par place : Map.copyOf changerait d'ordre d'une JVM à l'autre, et le moteur les parcourra. */
    private static <V> Map<String, V> sorted(Map<String, V> m) {
        return Collections.unmodifiableSortedMap(new TreeMap<>(m));
    }

    private static String footprint(JsonObject comps, JsonObject e) {
        return comps.getJsonObject(e.getString("component")).getString("footprint");
    }

    /** Seau de la composition : "1/appui", "2v/choix"… */
    private static String bucket(JsonObject comps, JsonObject e) {
        return footprint(comps, e) + "/" + comps.getJsonObject(e.getString("component")).getString("logic");
    }

    private static int cells(String footprint) {
        return switch (footprint) {
            case "2v" -> 2;
            case "2x2" -> 4;
            default -> 1;
        };
    }
}
