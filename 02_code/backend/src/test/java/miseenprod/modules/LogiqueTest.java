package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import jakarta.json.JsonValue;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * Série commune à toutes les logiques de composant (REGLES.md § 6, SPEC_LOTS.md L3 et L4), jouée sur chaque
 * commande de {@code config/catalogue.json} (commandes et démo) dont le composant porte la logique : but différent
 * de la valeur, but atteignable, entrée invalide refusée, phrase non vide.
 *
 * <p>Une logique l'hérite en donnant la logique, le payload que le composant Vue émet en atteignant le but, et des
 * payloads à refuser.
 */
abstract class LogiqueTest<C, V, I, G> {

    static final JsonObject CATALOGUE = lire(Path.of("..", "config", "catalogue.json"));
    static final int GRAINES = 200;

    abstract ComponentLogic<C, V, I, G> logique();

    /**
     * Payloads des actions que le composant Vue émet pour atteindre le but depuis la valeur : un seul le plus souvent,
     * plusieurs quand le but se fait pas à pas (relier, collecteurs) ; chacun sauf le dernier donne EN_COURS.
     */
    abstract List<JsonObject> gagnant(C config, V valeur, G but);

    /** Payloads à refuser pour cette commande, en plus de {@code {}}. */
    abstract List<JsonObject> invalides(C config);

    /** Faux si la valeur ne garde pas le but une fois atteint (geste à refaire : bouton, joystick). */
    boolean garde(C config) {
        return true;
    }

    /** Ordres de suite sur le même module, depuis la valeur de départ (1 si un but atteint épuise le module). */
    int ordresDeSuite(C config) {
        return 2;
    }

    /** Les commandes du catalogue qui portent cette logique, lues par {@code config()}. */
    List<C> configs() {
        JsonObject comps = CATALOGUE.getJsonObject("components");
        List<C> l = Stream.concat(CATALOGUE.getJsonArray("commands").stream(), CATALOGUE.getJsonArray("demo").stream())
                .map(JsonValue::asJsonObject)
                .filter(e -> comps.getJsonObject(e.getString("component")).getString("logic").equals(logique().logic()))
                .map(logique()::config)
                .toList();
        assertFalse(l.isEmpty(), "aucune commande de logique " + logique().logic());
        return l;
    }

    /** La commande du catalogue qui a ce libellé. */
    C config(String label) {
        return Stream.concat(CATALOGUE.getJsonArray("commands").stream(), CATALOGUE.getJsonArray("demo").stream())
                .map(JsonValue::asJsonObject)
                .filter(e -> e.getString("label").equals(label))
                .map(logique()::config)
                .findFirst().orElseThrow();
    }

    @Test
    void butDifferentDeLaValeurEtAtteignable() {
        for (C c : configs()) for (int s = 0; s < GRAINES; s++) {
            Random rng = new Random(s);
            V v = logique().initialValue(c, rng);
            for (int k = 0; k < ordresDeSuite(c); k++) {
                G but = logique().randomGoal(c, v, rng);
                String ou = c + ", graine " + s + ", but " + but + ", valeur " + v;
                assertFalse(logique().isSatisfied(c, v, but), "but déjà atteint : " + ou);
                List<JsonObject> ps = gagnant(c, v, but);
                for (int j = 0; j < ps.size(); j++) {
                    JsonObject p = ps.get(j);
                    I i = logique().parseInput(c, p).orElseThrow(() -> new AssertionError(p + " refusé : " + ou));
                    assertTrue(logique().hasEffect(c, v, i), p + " sans effet : " + ou);
                    assertEquals(j == ps.size() - 1 ? Verdict.ATTEINT : Verdict.EN_COURS, logique().judge(c, but, v, i), p + " : " + ou);
                    v = logique().apply(c, v, i);
                }
                assertEquals(garde(c), logique().isSatisfied(c, v, but), "valeur après le but : " + ou);
                assertNotNull(logique().valueJson(c, v), ou);
            }
        }
    }

    @Test
    void entreeInvalideRefusee() {
        for (C c : configs()) {
            assertTrue(logique().parseInput(c, JsonValue.EMPTY_JSON_OBJECT).isEmpty(), () -> "{} accepté : " + c);
            for (JsonObject p : invalides(c)) assertTrue(logique().parseInput(c, p).isEmpty(), () -> p + " accepté : " + c);
        }
    }

    @Test
    void phraseNonVide() {
        for (C c : configs()) for (int s = 0; s < GRAINES; s++) {
            Random rng = new Random(s);
            String phrase = logique().describe(c, logique().randomGoal(c, logique().initialValue(c, rng), rng));
            assertFalse(phrase == null || phrase.isBlank(), () -> "phrase vide : " + c);
            assertFalse(phrase.contains("{"), () -> phrase + " : " + c);
        }
    }

    /** Payload à partir de paires clé, valeur : {@code p("pressed", true, "ms", 120)}. */
    static JsonObject p(Object... cleValeur) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < cleValeur.length; i += 2) m.put((String) cleValeur[i], cleValeur[i + 1]);
        return Json.createObjectBuilder(m).build();
    }

    /** Tableau JSON : {@code a(0, 3, 6)}, {@code a("triangle", "rond")}. */
    static JsonArray a(Object... valeurs) {
        return Json.createArrayBuilder(Arrays.asList(valeurs)).build();
    }

    static JsonObject lire(Path f) {
        try (JsonReader r = Json.createReader(Files.newBufferedReader(f))) {
            return r.readObject();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
