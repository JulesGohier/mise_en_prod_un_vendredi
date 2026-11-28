package miseenprod.modules;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.random.RandomGenerator;

/**
 * Logiques à un seul but, sans valeur à régler : appui (01-03), maintien (04), rafale (05), viser (11), timing (23).
 * Le but est toujours d'aller au bout du geste ; l'entrée dit s'il est allé au bout.
 */
public final class Geste implements ComponentLogic<Commande, Void, Boolean, Boolean> {

    private static final Optional<Boolean> FINI = Optional.of(true);

    /** 01 {@code { pressed: true, ms }}, 02 {@code { hits }} (coups depuis le montage), 03 {@code { pressed: true }}. */
    public static final Geste APPUI = new Geste("appui", Map.of(
            "MpPoussoir", p -> vrai(p, "pressed"),
            "MpChampignon", p -> Commande.entier(p.get("hits")).filter(n -> n >= 1).flatMap(n -> FINI),
            "MpSousCapot", p -> vrai(p, "pressed")));

    /** {@code { completed: true }} ; lâché avant la fin, {@code { completed: false, progress }} ne fait rien. */
    public static final Geste MAINTIEN = new Geste("maintien", Map.of("MpMaintien", p -> fin(p, "completed")));

    /** {@code { full: true }} quand la jauge est pleine. */
    public static final Geste RAFALE = new Geste("rafale", Map.of("MpPompe", p -> vrai(p, "full")));

    /** {@code { locked: true }} à chaque recentrage du point. */
    public static final Geste VISER = new Geste("viser", Map.of("MpRadar", p -> vrai(p, "locked")));

    /** {@code { hit, angle }} ; arrêtée hors de la zone, {@code hit: false} ne fait rien. */
    public static final Geste TIMING = new Geste("timing", Map.of("MpAiguille", p -> fin(p, "hit")));

    private final String logic;
    /** Par composant : vrai si le payload finit le geste, faux s'il l'abandonne, vide s'il est invalide. */
    private final Map<String, Function<JsonObject, Optional<Boolean>>> lecteurs;

    private Geste(String logic, Map<String, Function<JsonObject, Optional<Boolean>>> lecteurs) {
        this.logic = logic;
        this.lecteurs = lecteurs;
    }

    private static Optional<Boolean> vrai(JsonObject p, String cle) {
        return JsonValue.TRUE.equals(p.get(cle)) ? FINI : Optional.empty();
    }

    /** {@code true} : fini ; {@code false} : geste raté ou abandonné, sans effet. */
    private static Optional<Boolean> fin(JsonObject p, String cle) {
        return JsonValue.FALSE.equals(p.get(cle)) ? Optional.of(false) : vrai(p, cle);
    }

    @Override public String logic() { return logic; }

    @Override public Commande config(JsonObject entry) { return Commande.lire(entry, lecteurs.keySet()); }

    @Override public JsonObject props(Commande c) { return c.props(); }

    @Override public Void initialValue(Commande c, RandomGenerator rng) { return null; }

    @Override public JsonValue valueJson(Commande c, Void v) { return JsonValue.NULL; }

    @Override public Optional<Boolean> parseInput(Commande c, JsonObject p) { return lecteurs.get(c.component()).apply(p); }

    @Override public Void apply(Commande c, Void v, Boolean fini) { return null; }

    @Override public boolean hasEffect(Commande c, Void v, Boolean fini) { return fini; }

    @Override public Boolean randomGoal(Commande c, Void v, RandomGenerator rng) { return true; }

    @Override public Verdict judge(Commande c, Boolean but, Void before, Boolean fini) {
        return fini ? Verdict.ATTEINT : Verdict.EN_COURS;
    }

    /** Un bouton doit être rappuyé (REGLES.md § 4) : jamais atteint d'avance. */
    @Override public boolean isSatisfied(Commande c, Void v, Boolean but) { return false; }

    @Override public String describe(Commande c, Boolean but) { return c.phrase(); }
}
