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
    /** essais d'une étape, puis de toute la partie : le hasard peut mener à une impasse, on retente avec la graine */
    private static final int ATTEMPTS = 100;

    /**
     * Une plaque : son entrée du catalogue (pour le lancement : composant, libellé et props de
     * {@code launch}) et sa case, comptée à partir de 1 comme dans panel.json. Toute plaque prend
     * 1 case, quelle que soit l'emprise de son composant (REGLES.md § 3, grille fixe).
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
        // une étape peut buter sur ce que la précédente a pris (paires pièges, libellés) : on reprend toute la partie
        for (int i = 0; i < ATTEMPTS; i++) {
            List<Stage> stages = stages(catalogue, etapes, roles, rng);
            if (stages != null) return new Draw(seed, roles, stages);
        }
        throw new IllegalStateException("tirage impossible : catalogue trop court pour les compositions d'etapes.json ?");
    }

    /** Toutes les étapes, ou null si l'une d'elles est une impasse. */
    private static List<Stage> stages(JsonObject catalogue, JsonObject etapes, Map<String, String> roles, Random rng) {
        List<Stage> stages = new ArrayList<>();
        Set<String> previous = Set.of();
        for (JsonObject s : etapes.getJsonArray("stages").getValuesAs(JsonObject.class)) {
            Stage stage = stage(catalogue, s, roles, previous, rng);
            if (stage == null) return null;
            stages.add(stage);
            previous = new HashSet<>();
            for (List<Plate> panel : stage.panels().values())
                for (Plate p : panel) previous.add(p.entry().getString("label"));
        }
        return List.copyOf(stages);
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
        // le hasard peut mener à une impasse (paires pièges ou quotas) : on retente, toujours avec la graine
        for (int i = 0; i < ATTEMPTS; i++) {
            Map<String, List<Plate>> panels = panels(cat, s, holder, previous, rng);
            if (panels != null) return new Stage(s.getString("id"), announcer, holder, panels, orders(s));
        }
        return null;
    }

    /**
     * Les panneaux d'une étape, ou null si ce tirage-ci est une impasse. La composition compte les commandes de
     * l'équipe par geste (REGLES.md § 3, décision du 30 nov. 2026) : chaque panneau en reçoit autant, jamais plus de
     * {@code gestureMax} fois le même geste. Le bouton de lancement s'y ajoute chez son porteur, hors composition :
     * il ne compte ni parmi les commandes ni dans la variété des gestes.
     */
    private static Map<String, List<Plate>> panels(JsonObject cat, JsonObject s, String holder, Set<String> previous, Random rng) {
        String id = s.getString("id");
        JsonObject comps = cat.getJsonObject("components");
        JsonObject l = cat.getJsonObject("launch");
        Map<String, Integer> team = new TreeMap<>(); // ordre fixe : le hasard parcourt ces maps
        s.getJsonObject("composition").forEach((g, n) -> team.put(g, ((JsonNumber) n).intValue()));
        Map<String, Map<String, Integer>> perSeat = allot(team, s.getInt("gestureMax"), rng);
        if (perSeat == null) return null;
        Map<String, Integer> need = new HashMap<>(team);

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
            String g = gesture(comps, pair.get(0));
            if (trapPairs == 0 || need.getOrDefault(g, 0) < 2) continue;
            chosen.computeIfAbsent(g, k -> new ArrayList<>()).addAll(pair);
            need.merge(g, -2, Integer::sum);
            trapPairs--;
        }
        for (JsonObject e : pool) {
            String g = gesture(comps, e);
            if (e.containsKey("trap") || need.getOrDefault(g, 0) == 0) continue;
            chosen.computeIfAbsent(g, k -> new ArrayList<>()).add(e);
            need.merge(g, -1, Integer::sum);
        }
        if (trapPairs > 0 || need.values().stream().anyMatch(n -> n > 0)) return null;

        JsonObject launch = Json.createObjectBuilder()
                .add("component", l.getString("component"))
                .add("label", l.getJsonObject("buttons").getString(id))
                .add("props", l.getJsonObject("props"))
                .build();
        // les deux membres d'une paire tombent sur deux panneaux, ou sur un même là où un geste peut revenir (prod) ;
        // le bouton de lancement s'ajoute chez son porteur
        chosen.values().forEach(list -> Collections.shuffle(list, rng));
        Map<String, List<Plate>> panels = new HashMap<>();
        for (String seat : SEATS) {
            List<JsonObject> mine = new ArrayList<>();
            if (seat.equals(holder)) mine.add(launch);
            perSeat.get(seat).forEach((g, n) -> {
                List<JsonObject> from = chosen.getOrDefault(g, List.of());
                List<JsonObject> taken = from.subList(0, n);
                mine.addAll(taken);
                taken.clear();
            });
            panels.put(seat, place(s, mine, launch, rng));
        }
        return sorted(panels);
    }

    /**
     * Répartit les gestes de l'équipe entre les trois panneaux : chacun en reçoit autant (le total divisé par 3),
     * jamais plus de {@code max} fois le même. Les gestes les plus nombreux passent d'abord, chaque unité va au
     * panneau qui a le plus de place (à égalité, au hasard). Null si ce hasard-ci n'y arrive pas.
     */
    private static Map<String, Map<String, Integer>> allot(Map<String, Integer> team, int max, Random rng) {
        int total = team.values().stream().mapToInt(Integer::intValue).sum();
        Map<String, Integer> room = new TreeMap<>();
        Map<String, Map<String, Integer>> got = new TreeMap<>();
        for (String seat : SEATS) {
            room.put(seat, total / 3);
            got.put(seat, new TreeMap<>());
        }
        List<String> gestures = new ArrayList<>(team.keySet());
        Collections.shuffle(gestures, rng);
        gestures.sort(Comparator.comparingInt(g -> -team.get(g))); // tri stable : le hasard départage les égalités
        for (String g : gestures) {
            for (int left = team.get(g); left > 0; left--) {
                List<String> seats = new ArrayList<>(SEATS);
                Collections.shuffle(seats, rng);
                String best = null;
                for (String seat : seats)
                    if (room.get(seat) > 0 && got.get(seat).getOrDefault(g, 0) < max && (best == null || room.get(seat) > room.get(best)))
                        best = seat;
                if (best == null) return null;
                give(got, room, best, g);
            }
        }
        return got;
    }

    private static void give(Map<String, Map<String, Integer>> got, Map<String, Integer> room, String seat, String g) {
        got.get(seat).merge(g, 1, Integer::sum);
        room.merge(seat, -1, Integer::sum);
    }

    /** Chaque plaque sur 1 case tirée parmi les cols × rows ; les cases restantes ne reçoivent rien. */
    private static List<Plate> place(JsonObject s, List<JsonObject> entries, JsonObject launch, Random rng) {
        int cols = s.getInt("cols");
        List<Integer> cells = new ArrayList<>();
        for (int i = 0; i < cols * s.getInt("rows"); i++) cells.add(i);
        if (entries.size() > cells.size())
            throw new IllegalStateException("étape " + s.getString("id") + " : " + entries.size() + " commandes pour " + cells.size() + " cases");
        Collections.shuffle(cells, rng);
        List<Plate> plates = new ArrayList<>();
        for (int i = 0; i < entries.size(); i++)
            plates.add(new Plate(entries.get(i), entries.get(i) == launch, cells.get(i) % cols + 1, cells.get(i) / cols + 1));
        plates.sort(Comparator.comparingInt(Plate::row).thenComparingInt(Plate::col));
        return List.copyOf(plates);
    }

    /**
     * Scénario des ordres (REGLES.md § 4) : tourniquet soi, 1er coéquipier, 2e coéquipier, en sautant
     * qui n'a plus d'action, coupé en ordres de actionsPerOrder actions. Le lancement n'en fait jamais partie, prod
     * comprise : « Livrer le site » est lu après tous les ordres, comme les autres (décision du 30 nov. 2026, soir).
     */
    private static Map<String, List<List<String>>> orders(JsonObject s) {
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
        Map<String, List<List<String>>> frozen = new HashMap<>();
        all.forEach((seat, mine) -> frozen.put(seat, mine.stream().map(List::copyOf).toList()));
        return sorted(frozen);
    }

    /** Rangées par place : Map.copyOf changerait d'ordre d'une JVM à l'autre, et le moteur les parcourra. */
    private static <V> Map<String, V> sorted(Map<String, V> m) {
        return Collections.unmodifiableSortedMap(new TreeMap<>(m));
    }

    /** Geste d'une commande (catalogue.json, clé {@code gesture} de son composant) : appuyer, tourner, taper… */
    private static String gesture(JsonObject comps, JsonObject e) {
        return comps.getJsonObject(e.getString("component")).getString("gesture");
    }
}
