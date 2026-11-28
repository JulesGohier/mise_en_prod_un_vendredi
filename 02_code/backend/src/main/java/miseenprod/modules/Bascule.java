package miseenprod.modules;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;

/** Logique « bascule » : une position, vrai ou faux (06, 07, 09, 10). */
public final class Bascule implements ComponentLogic<Bascule.Config, Boolean, Boolean, Boolean> {

    /** @param cle champ du payload : {@code on} (06, 07), {@code checked} (09), {@code unlocked} (10) */
    public record Config(Commande commande, String cle) {}

    static final Map<String, String> CLES = Map.of("MpTige", "on", "MpBascule", "on", "MpCase", "checked", "MpCle", "unlocked");

    @Override public String logic() { return "bascule"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, CLES.keySet());
        if (!c.values().keySet().equals(Set.of("true", "false")))
            throw new IllegalArgumentException(c.label() + " : values doit dire true et false");
        return new Config(c, CLES.get(c.component()));
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    @Override public Boolean initialValue(Config c, RandomGenerator rng) { return rng.nextBoolean(); }

    @Override public JsonValue valueJson(Config c, Boolean v) { return v ? JsonValue.TRUE : JsonValue.FALSE; }

    @Override public Optional<Boolean> parseInput(Config c, JsonObject p) {
        JsonValue v = p.get(c.cle());
        return JsonValue.TRUE.equals(v) ? Optional.of(true) : JsonValue.FALSE.equals(v) ? Optional.of(false) : Optional.empty();
    }

    @Override public Boolean apply(Config c, Boolean v, Boolean i) { return i; }

    @Override public boolean hasEffect(Config c, Boolean v, Boolean i) { return !i.equals(v); }

    @Override public Boolean randomGoal(Config c, Boolean v, RandomGenerator rng) { return !v; }

    @Override public Verdict judge(Config c, Boolean but, Boolean before, Boolean i) {
        return i.equals(but) ? Verdict.ATTEINT : Verdict.RATE;
    }

    @Override public boolean isSatisfied(Config c, Boolean v, Boolean but) { return v.equals(but); }

    @Override public String describe(Config c, Boolean but) { return c.commande().dire(but.toString()); }
}
