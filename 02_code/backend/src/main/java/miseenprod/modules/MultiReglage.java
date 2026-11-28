package miseenprod.modules;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Logique « multi-réglage » : tous les niveaux de la table de mixage (20), toutes les cases de la matrice (27).
 * Valeur, entrée et but ont un nombre par curseur, ou par case (1 = allumée), ligne par ligne.
 */
public final class MultiReglage implements ComponentLogic<MultiReglage.Config, List<Integer>, List<Integer>, List<Integer>> {

    /**
     * @param max  niveau maximal d'un curseur (20) ; 1 pour la matrice (27)
     * @param noms nom de chaque curseur, ou repère de chaque case (A1, B1… ligne par ligne)
     */
    public record Config(Commande commande, int max, List<String> noms) {
        boolean matrice() { return commande.component().equals("MpMatrice"); }
    }

    static final Set<String> COMPOSANTS = Set.of("MpMixage", "MpMatrice");

    @Override public String logic() { return "multi-réglage"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, COMPOSANTS);
        if (c.component().equals("MpMixage")) {
            List<String> noms = c.textes("names");
            if (noms.size() != c.entier("count", 3)) throw new IllegalArgumentException(c.label() + " : un nom par curseur");
            return new Config(c, c.entier("max", 10), noms);
        }
        int rows = c.entier("rows", 3), cols = c.entier("cols", 3); // défauts du composant Vue
        List<String> col = c.props().containsKey("colLabels") ? c.textes("colLabels") : List.of("A", "B", "C", "D", "E", "F");
        List<String> row = c.props().containsKey("rowLabels") ? c.textes("rowLabels") : List.of("1", "2", "3", "4", "5", "6");
        return new Config(c, 1, IntStream.range(0, rows * cols).mapToObj(i -> col.get(i % cols) + row.get(i / cols)).toList());
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    /** Curseurs au hasard ; matrice toute éteinte. */
    @Override public List<Integer> initialValue(Config c, RandomGenerator rng) {
        int n = c.noms().size();
        return c.matrice() ? Collections.nCopies(n, 0) : IntStream.range(0, n).mapToObj(i -> rng.nextInt(c.max() + 1)).toList();
    }

    @Override public JsonValue valueJson(Config c, List<Integer> v) {
        return Json.createArrayBuilder(c.matrice() ? v.stream().map(x -> x == 1).toList() : v).build();
    }

    /** Mixage {@code { levels }}, matrice {@code { cells, lit }} : le tableau entier, un nombre ou un booléen par place. */
    @Override public Optional<List<Integer>> parseInput(Config c, JsonObject p) {
        if (!(p.get(c.matrice() ? "cells" : "levels") instanceof JsonArray a) || a.size() != c.noms().size()) return Optional.empty();
        List<Integer> l = new ArrayList<>();
        for (JsonValue x : a) {
            Optional<Integer> k = c.matrice()
                    ? (JsonValue.TRUE.equals(x) ? Optional.of(1) : JsonValue.FALSE.equals(x) ? Optional.of(0) : Optional.empty())
                    : Commande.entier(x).filter(n -> n >= 0 && n <= c.max());
            if (k.isEmpty()) return Optional.empty();
            l.add(k.get());
        }
        return Optional.of(List.copyOf(l));
    }

    @Override public List<Integer> apply(Config c, List<Integer> v, List<Integer> i) { return i; }

    @Override public boolean hasEffect(Config c, List<Integer> v, List<Integer> i) { return !i.equals(v); }

    /** Mixage : chaque curseur change de niveau. Matrice : 2 ou 3 cases allumées, pas celles du moment. */
    @Override public List<Integer> randomGoal(Config c, List<Integer> v, RandomGenerator rng) {
        int n = c.noms().size();
        if (!c.matrice()) return IntStream.range(0, n).mapToObj(i -> { int r = rng.nextInt(c.max()); return r >= v.get(i) ? r + 1 : r; }).toList();
        List<Integer> but;
        do {
            but = new ArrayList<>(Collections.nCopies(n, 0));
            for (int k = 2 + rng.nextInt(2); but.stream().mapToInt(Integer::intValue).sum() < k; ) but.set(rng.nextInt(n), 1);
        } while (but.equals(v));
        return List.copyOf(but);
    }

    /** Un réglage en chemin : ni coche ni erreur. */
    @Override public Verdict judge(Config c, List<Integer> but, List<Integer> before, List<Integer> i) {
        return i.equals(but) ? Verdict.ATTEINT : Verdict.EN_COURS;
    }

    @Override public boolean isSatisfied(Config c, List<Integer> v, List<Integer> but) { return v.equals(but); }

    /** Mixage « clim 3, zik 5, râles 2 » ; matrice « A1, B2 et C3 ». */
    @Override public String describe(Config c, List<Integer> but) {
        List<String> l = IntStream.range(0, but.size())
                .filter(i -> !c.matrice() || but.get(i) == 1)
                .mapToObj(i -> c.matrice() ? c.noms().get(i) : c.noms().get(i) + " " + but.get(i))
                .toList();
        String v = c.matrice() && l.size() > 1
                ? String.join(", ", l.subList(0, l.size() - 1)) + " et " + l.get(l.size() - 1)
                : l.stream().collect(Collectors.joining(", "));
        return c.commande().phrase().replace("{v}", v);
    }
}
