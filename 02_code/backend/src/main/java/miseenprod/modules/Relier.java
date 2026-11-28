package miseenprod.modules;

import jakarta.json.Json;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.IntStream;

/**
 * Logique « relier » : tirer chaque fil de gauche jusqu'à la borne de sa couleur (34). La valeur donne, pour chaque
 * fil, la borne reliée (−1 = libre) ; les fils restent reliés une fois le but atteint.
 */
public final class Relier implements ComponentLogic<Relier.Config, List<Integer>, Relier.Essai, Boolean> {

    /** Le fil {@code left} tiré jusqu'à la borne {@code right}. */
    public record Essai(int left, int right) {}

    /** @param bornes pour chaque borne de droite, le fil de gauche qui y va ({@code rightOrder} du composant) */
    public record Config(Commande commande, List<Integer> bornes) {}

    @Override public String logic() { return "relier"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, Set.of("MpRelier"));
        int n = c.props().containsKey("colors") ? c.props().getJsonArray("colors").size() : 4;
        List<Integer> bornes = c.props().containsKey("rightOrder") // défauts du composant Vue
                ? c.props().getJsonArray("rightOrder").getValuesAs(JsonNumber::intValue)
                : List.of(2, 0, 3, 1);
        // shortcut: allowWrong (fil faux gardé) n'est pas suivi par le serveur ; à ajouter si une commande le veut
        if (!new HashSet<>(bornes).equals(new HashSet<>(IntStream.range(0, n).boxed().toList())) || c.props().getBoolean("allowWrong", false))
            throw new IllegalArgumentException(c.label() + " : rightOrder doit ranger les " + n + " fils, sans allowWrong");
        return new Config(c, bornes);
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    @Override public List<Integer> initialValue(Config c, RandomGenerator rng) { return Collections.nCopies(c.bornes().size(), -1); }

    @Override public JsonValue valueJson(Config c, List<Integer> v) { return Json.createArrayBuilder(v).build(); }

    /** {@code { left, right, correct }} ; le serveur refait {@code correct} lui-même. */
    @Override public Optional<Essai> parseInput(Config c, JsonObject p) {
        int n = c.bornes().size();
        return Commande.entier(p.get("left")).filter(l -> l >= 0 && l < n)
                .flatMap(l -> Commande.entier(p.get("right")).filter(r -> r >= 0 && r < n).map(r -> new Essai(l, r)));
    }

    @Override public List<Integer> apply(Config c, List<Integer> v, Essai e) {
        if (!juste(c, e)) return v; // le composant ne garde pas un fil faux
        List<Integer> a = new ArrayList<>(v);
        a.set(e.left(), e.right());
        return List.copyOf(a);
    }

    /** Sans effet si le fil ou la borne sont déjà pris (le composant ne le permet pas). */
    @Override public boolean hasEffect(Config c, List<Integer> v, Essai e) { return v.get(e.left()) < 0 && !v.contains(e.right()); }

    @Override public Boolean randomGoal(Config c, List<Integer> v, RandomGenerator rng) {
        if (isSatisfied(c, v, true)) throw new IllegalStateException(c.commande().label() + " : déjà tout relié, plus aucun but possible");
        return true;
    }

    /** Un fil faux est une erreur ; un bon fil, ni coche ni erreur, jusqu'au dernier. */
    @Override public Verdict judge(Config c, Boolean but, List<Integer> before, Essai e) {
        if (!juste(c, e)) return Verdict.RATE;
        return isSatisfied(c, apply(c, before, e), but) ? Verdict.ATTEINT : Verdict.EN_COURS;
    }

    @Override public boolean isSatisfied(Config c, List<Integer> v, Boolean but) { return !v.contains(-1); }

    @Override public String describe(Config c, Boolean but) { return c.commande().phrase(); }

    private static boolean juste(Config c, Essai e) { return c.bornes().get(e.right()) == e.left(); }
}
