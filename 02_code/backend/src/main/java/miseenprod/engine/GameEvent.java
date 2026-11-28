package miseenprod.engine;

import jakarta.json.JsonObject;

/**
 * Ce qui fait avancer la partie (REGLES.md § 9 « Le moteur ») : les messages des joueurs et de l'arbitre, déjà
 * attribués à leur place par le serveur (L7, qui vérifie le jeton), et le tic de l'horloge.
 */
public sealed interface GameEvent {

    /** Le temps passe de {@code timings.tickMs} (100 ms) : le moteur n'a pas d'autre horloge. */
    record Tick() implements GameEvent {}

    /** Un poste vient d'ouvrir sa place (join accepté par L7) : le moteur lui renvoie de quoi se remettre à jour. */
    record Join(String seat) implements GameEvent {}

    record Ready(String seat, String name) implements GameEvent {}

    /** {@code payload} : l'objet émis tel quel par le composant ; {@code seq} sert au journal, pas au moteur. */
    record Action(String seat, String module, JsonObject payload, long seq) implements GameEvent {}

    record Setup(String team) implements GameEvent {}

    /** La graine est tirée par L7, qui la garde au journal : le moteur n'a pas de hasard à lui. */
    record OpenDemo(long seed) implements GameEvent {}

    record SkipToLaunch() implements GameEvent {}

    record RestartDemo() implements GameEvent {}

    /** Envoyé par l'arbitre, ou par L7 quand un poste se tait plus de 2 s (CL-21). */
    record Pause() implements GameEvent {}

    record Resume() implements GameEvent {}

    record Abort() implements GameEvent {}

    record Validate() implements GameEvent {}

    record Penalty(int ms, String reason) implements GameEvent {}
}
