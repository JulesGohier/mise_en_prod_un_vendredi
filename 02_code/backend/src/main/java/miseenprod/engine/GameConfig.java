package miseenprod.engine;

import jakarta.json.JsonObject;

/** Réglages d'une partie, lus par le serveur (L7) dans config/ : catalogue.json et etapes.json. Rien en dur dans le moteur. */
public record GameConfig(JsonObject catalogue, JsonObject etapes) {

    int timing(String key) {
        return etapes.getJsonObject("timings").getInt(key);
    }

    int spam(String key) {
        return etapes.getJsonObject("timings").getJsonObject("spam").getInt(key);
    }

    int penalty(String key) {
        return etapes.getJsonObject("penalties").getInt(key);
    }

    /** 0 : la démo, puis les six étapes. */
    JsonObject stage(int i) {
        return etapes.getJsonArray("stages").getJsonObject(i);
    }

    int lastStage() {
        return etapes.getJsonArray("stages").size() - 1;
    }
}
