package miseenprod.engine;

import jakarta.json.JsonObject;

/**
 * Un message à envoyer à une place (A, B ou C), au format des exemples de contrat/. Un {@code snapshot} sort sans
 * {@code token} : le serveur (L7), qui tient les jetons, l'ajoute.
 */
public record Outgoing(String seat, JsonObject message) {}
