package miseenprod.modules;

import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.Optional;
import java.util.random.RandomGenerator;

/**
 * Contrat d'une logique de composant (succède à {@code ModuleDefinition}, REGLES.md § 6).
 * Validé par l'équipe le 28 nov. 2026 ; implémenté par L3 (logiques simples) et L4 (composées).
 *
 * <p>Pure : ni réseau, ni horloge, ni hasard hors du {@code rng} reçu. Les gestes chronométrés
 * (maintien, timing, vitesse) arrivent déjà mesurés par le navigateur dans le payload.
 *
 * @param <C> configuration d'une commande (lue dans le catalogue, figée au tirage)
 * @param <V> valeur du composant (ce que porte son v-model)
 * @param <I> entrée du joueur : le payload de l'événement {@code action} du composant Vue, lu tel
 *            quel ({@code {"code":"427"}}, {@code {"sequence":[0,1,3]}}, {@code {"path":[0,3,6]}}…)
 * @param <G> but d'une action d'ordre (peut différer de I : relier vise toutes les paires,
 *            une entrée n'en relie qu'une)
 */
public interface ComponentLogic<C, V, I, G> {

    /** Nom de la logique, celui de {@code catalogue.ts} : "appui", "séquence"… */
    String logic();

    /** Lit la configuration d'une commande du catalogue. */
    C config(JsonObject entry);

    /** Props Vue envoyées au composant dans le message {@code panel}. */
    JsonObject props(C config);

    /** Valeur de départ, tirée avec la graine de la partie. */
    V initialValue(C config, RandomGenerator rng);

    /** Valeur envoyée au composant (v-model) dans {@code panel} et {@code value}. */
    JsonValue valueJson(C config, V value);

    /** Lit le payload d'une {@code action} ; vide si invalide ou fabriqué (CL-26). */
    Optional<I> parseInput(C config, JsonObject payload);

    /** Nouvelle valeur après l'entrée. */
    V apply(C config, V value, I input);

    /** Faux si l'entrée ne change rien : ni action, ni erreur (CL-05). */
    boolean hasEffect(C config, V value, I input);

    /** But d'une action d'ordre, jamais déjà atteint avec la valeur du moment. */
    G randomGoal(C config, V value, RandomGenerator rng);

    /** Juge une entrée par rapport au but de l'ordre qui réserve ce composant. */
    Verdict judge(C config, G goal, V before, I input);

    /** Vrai si la valeur atteint déjà le but : validé tout seul quand son tour arrive en prod (REGLES.md § 4). */
    boolean isSatisfied(C config, V value, G goal);

    /** Phrase de l'ordre, à l'infinitif : « Mettre le port de l'API sur 8080 ». */
    String describe(C config, G goal);
}
