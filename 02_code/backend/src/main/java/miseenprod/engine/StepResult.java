package miseenprod.engine;

import java.util.List;

/** Le nouvel état et les messages à envoyer, dans l'ordre. */
public record StepResult(GameState state, List<Outgoing> out) {}
