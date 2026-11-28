package miseenprod.modules;

import jakarta.json.JsonArray;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonString;
import jakarta.json.JsonValue;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Ce que toutes les logiques lisent d'une entrée de {@code config/catalogue.json} (format : SPEC_LOTS.md, L1).
 *
 * @param values buts écrits dans l'entrée : la valeur en texte ({@code "true"}, {@code "8"}, {@code "up"}) → ce
 *               que la phrase en dit ({@code say}, sinon la valeur) ; vide si l'entrée n'en donne pas
 */
public record Commande(String component, String label, String phrase, JsonObject props, Map<String, String> values) {

    static Commande lire(JsonObject entry, Set<String> composants) {
        String component = entry.getString("component");
        if (!composants.contains(component)) throw new IllegalArgumentException(component + " n'a pas cette logique");
        String label = entry.getString("label");
        Map<String, String> values = new LinkedHashMap<>();
        if (entry.containsKey("values")) for (JsonValue v : entry.getJsonArray("values")) {
            if (v instanceof JsonObject o) values.put(texte(o.get("value")), o.getString("say"));
            else values.put(texte(v), texte(v));
        }
        // le bouton de lancement n'a pas de phrase : c'est son libellé (SPEC_LOTS.md, L1)
        String phrase = entry.getString("phrase", Character.toLowerCase(label.charAt(0)) + label.substring(1));
        JsonObject props = entry.containsKey("props") ? entry.getJsonObject("props") : JsonValue.EMPTY_JSON_OBJECT;
        return new Commande(component, label, phrase, props, Collections.unmodifiableMap(values));
    }

    /** La phrase avec {@code {v}} remplacé par ce qu'on dit du but. */
    String dire(String but) {
        return phrase.replace("{v}", values.getOrDefault(but, but));
    }

    /** Les buts que retient {@code values}, sinon tous. */
    List<String> retenus(List<String> tous) {
        if (values.isEmpty()) return tous;
        if (!tous.containsAll(values.keySet())) throw new IllegalArgumentException(label + " : values hors de " + tous);
        return List.copyOf(values.keySet());
    }

    int entier(String prop, int defaut) {
        return props.getInt(prop, defaut);
    }

    List<String> textes(String prop) {
        return liste(prop).getValuesAs(JsonString::getString);
    }

    /** Le champ {@code champ} de chaque objet de la liste {@code prop} (ex. le nom de chaque fil). */
    List<String> noms(String prop, String champ) {
        return liste(prop).getValuesAs((JsonObject o) -> o.getString(champ));
    }

    // shortcut: les listes n'ont pas la valeur par défaut du composant Vue, l'entrée doit les donner (toutes le font)
    private JsonArray liste(String prop) {
        if (!props.containsKey(prop)) throw new IllegalArgumentException(label + " : props." + prop + " manque");
        return props.getJsonArray(prop);
    }

    static String texte(JsonValue v) {
        return v instanceof JsonString s ? s.getString() : v.toString();
    }

    /** Entier d'un payload ; vide s'il manque, n'est pas un nombre, a des décimales ou sort des int. */
    static Optional<Integer> entier(JsonValue v) {
        if (!(v instanceof JsonNumber n)) return Optional.empty();
        try {
            return Optional.of(n.intValueExact());
        } catch (ArithmeticException e) {
            return Optional.empty();
        }
    }
}
