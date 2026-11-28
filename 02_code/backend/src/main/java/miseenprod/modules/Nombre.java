package miseenprod.modules;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.IntStream;

/** Logique « nombre » : un entier à régler (08, 12, 14, 15, 18, 19, 24). */
public final class Nombre implements ComponentLogic<Nombre.Config, Integer, Integer, Integer> {

    /**
     * @param cle  champ du payload qui porte la valeur
     * @param bits nombre de micro-interrupteurs du DIP (24), dont le v-model est un tableau de bits ; 0 ailleurs
     * @param buts valeurs qu'un ordre peut demander : {@code values}, sinon toute la plage des props
     */
    public record Config(Commande commande, String cle, int min, int max, int pas, int bits, List<Integer> buts) {
        boolean valide(int v) { return v >= min && v <= max && (v - min) % pas == 0; }
    }

    static final Set<String> COMPOSANTS =
            Set.of("MpLevierCrans", "MpPotar", "MpManivelle", "MpVanne", "MpCurseur", "MpCompteur", "MpDip");

    @Override public String logic() { return "nombre"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, COMPOSANTS);
        Config bornes = switch (c.component()) { // valeurs par défaut : celles des composants Vue
            case "MpLevierCrans" -> new Config(c, "notch", 0, c.entier("notches", 10) - 1, 1, 0, List.of());
            case "MpPotar" -> new Config(c, "value", 0, c.entier("max", 11), 1, 0, List.of());
            case "MpManivelle" -> new Config(c, "turns", 0, Integer.MAX_VALUE, 1, 0, List.of()); // pas de maximum
            case "MpVanne" -> new Config(c, "crans", 0, c.entier("maxCrans", 10), 1, 0, List.of());
            case "MpCurseur" -> new Config(c, "value", c.entier("min", 0), c.entier("max", 100), c.entier("step", 1), 0, List.of());
            case "MpCompteur" -> new Config(c, "value", c.entier("min", 0), c.entier("max", 20), c.entier("step", 1), 0, List.of());
            default -> { // MpDip
                int n = c.entier("count", 8);
                yield new Config(c, "value", 0, (1 << n) - 1, 1, n, List.of());
            }
        };
        // sans maximum (manivelle), values est obligatoire : la liste vide est refusée plus bas
        List<Integer> buts = c.values().isEmpty() && bornes.max() < Integer.MAX_VALUE
                ? IntStream.iterate(bornes.min(), v -> v <= bornes.max(), v -> v + bornes.pas()).boxed().toList()
                : c.values().keySet().stream().map(Integer::valueOf).toList();
        if (buts.size() < 2 || !buts.stream().allMatch(bornes::valide))
            throw new IllegalArgumentException(c.label() + " : buts " + buts + " invalides");
        return new Config(c, bornes.cle(), bornes.min(), bornes.max(), bornes.pas(), bornes.bits(), buts);
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    @Override public Integer initialValue(Config c, RandomGenerator rng) { return c.buts().get(rng.nextInt(c.buts().size())); }

    /** Le nombre, ou pour le DIP ses bits, poids fort en premier. */
    @Override public JsonValue valueJson(Config c, Integer v) {
        if (c.bits() == 0) return Json.createValue(v);
        return Json.createArrayBuilder(IntStream.range(0, c.bits()).mapToObj(i -> (v >> (c.bits() - 1 - i) & 1) == 1).toList()).build();
    }

    @Override public Optional<Integer> parseInput(Config c, JsonObject p) {
        return Commande.entier(p.get(c.cle())).filter(c::valide);
    }

    @Override public Integer apply(Config c, Integer v, Integer i) { return i; }

    @Override public boolean hasEffect(Config c, Integer v, Integer i) { return !i.equals(v); }

    @Override public Integer randomGoal(Config c, Integer v, RandomGenerator rng) {
        List<Integer> l = c.buts().stream().filter(b -> !b.equals(v)).toList();
        return l.get(rng.nextInt(l.size()));
    }

    /** Une autre valeur est un cran sur le chemin (touches ±, flèches, bits un par un) : ni coche ni erreur. */
    @Override public Verdict judge(Config c, Integer but, Integer before, Integer i) {
        return i.equals(but) ? Verdict.ATTEINT : Verdict.EN_COURS;
    }

    @Override public boolean isSatisfied(Config c, Integer v, Integer but) { return v.equals(but); }

    @Override public String describe(Config c, Integer but) { return c.commande().dire(but.toString()); }
}
