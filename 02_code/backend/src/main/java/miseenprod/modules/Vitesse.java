package miseenprod.modules;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;

/**
 * Logique « vitesse » : passer le bon badge d'un geste ni trop vif ni trop lent (33), tenir la dynamo dans la
 * zone (36). Le navigateur mesure le geste. L'entrée est l'index du badge lu, −1 s'il est passé hors de la
 * fourchette (pas lu : rien), 0 pour la dynamo tenue.
 */
public final class Vitesse implements ComponentLogic<Vitesse.Config, Void, Integer, Integer> {

    /**
     * @param badges noms des badges (33) ; vide pour la dynamo (36), dont le seul but est 0
     * @param buts   badges qu'un ordre peut demander ({@code values}, sinon tous)
     */
    public record Config(Commande commande, List<String> badges, List<Integer> buts, int minMs, int maxMs) {}

    static final Set<String> COMPOSANTS = Set.of("MpBadge", "MpDynamo");

    @Override public String logic() { return "vitesse"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, COMPOSANTS);
        if (c.component().equals("MpDynamo")) return new Config(c, List.of(), List.of(0), 0, 0);
        List<String> badges = c.noms("badges", "name");
        List<Integer> buts = c.retenus(badges).stream().map(badges::indexOf).toList();
        return new Config(c, badges, buts, c.entier("minMs", 350), c.entier("maxMs", 1100)); // défauts du composant Vue
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    @Override public Void initialValue(Config c, RandomGenerator rng) { return null; }

    @Override public JsonValue valueJson(Config c, Void v) { return JsonValue.NULL; }

    @Override public Optional<Integer> parseInput(Config c, JsonObject p) {
        if (c.badges().isEmpty()) return JsonValue.TRUE.equals(p.get("held")) ? Optional.of(0) : Optional.empty();
        Optional<Integer> ms = Commande.entier(p.get("ms")).filter(t -> t >= 0);
        return Commande.entier(p.get("badge"))
                .filter(b -> b >= 0 && b < c.badges().size() && c.badges().get(b).equals(p.getString("name", null)))
                .flatMap(b -> ms.map(t -> t >= c.minMs() && t <= c.maxMs() ? b : -1));
    }

    @Override public Void apply(Config c, Void v, Integer badge) { return null; }

    @Override public boolean hasEffect(Config c, Void v, Integer badge) { return badge >= 0; }

    @Override public Integer randomGoal(Config c, Void v, RandomGenerator rng) { return c.buts().get(rng.nextInt(c.buts().size())); }

    /** Le bon badge ; un autre badge, lu, est une erreur ; un badge pas lu, ni coche ni erreur. */
    @Override public Verdict judge(Config c, Integer but, Void before, Integer badge) {
        return badge.equals(but) ? Verdict.ATTEINT : badge < 0 ? Verdict.EN_COURS : Verdict.RATE;
    }

    /** Un geste à refaire à chaque ordre. */
    @Override public boolean isSatisfied(Config c, Void v, Integer but) { return false; }

    @Override public String describe(Config c, Integer but) {
        return c.badges().isEmpty() ? c.commande().phrase() : c.commande().dire(c.badges().get(but));
    }
}
