package miseenprod.modules;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.json.Json;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonString;
import jakarta.json.JsonValue;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

/** Séquence (16, 17, 21, 22, 26, 32, 35) : la saisie exacte ; les collecteurs dans l'ordre. */
class SequenceTest extends LogiqueTest<Sequence.Config, JsonValue, JsonValue, JsonValue> {

    final Sequence logique = new Sequence();

    @Override ComponentLogic<Sequence.Config, JsonValue, JsonValue, JsonValue> logique() { return logique; }

    @Override List<JsonObject> gagnant(Sequence.Config c, JsonValue v, JsonValue but) {
        return switch (c.component()) {
            case "MpCollecteurs" -> IntStream.rangeClosed(((JsonNumber) v).intValue(), c.commande().entier("count", 10))
                    .mapToObj(k -> p("value", k, "correct", true)).toList();
            case "MpPads" -> List.of(p("sequence", Json.createArrayBuilder(but.asJsonArray().getValuesAs(JsonString::getString)
                    .stream().map(c.pads()::indexOf).toList()).build(), "symbols", but));
            default -> List.of(p(Sequence.CHAMPS.get(c.component()), but));
        };
    }

    @Override List<JsonObject> invalides(Sequence.Config c) {
        return switch (c.component()) {
            case "MpMolettes" -> List.of(p("code", "12"), p("code", "12a4"), p("code", 123));
            case "MpCadran" -> List.of(p("number", "12345"), p("number", "1a"), p("number", 15));
            case "MpPave" -> List.of(p("code", "12345"), p("code", "✓"), p("code", "G"));
            case "MpTerminal" -> List.of(p("command", "ls"), p("command", ""), p("command", "git  push"));
            case "MpPads" -> List.of(p("sequence", a(0), "symbols", a("nope")), p("sequence", a(99), "symbols", a("x")),
                    p("sequence", Json.createArrayBuilder(Collections.nCopies(7, 0)).build(),
                            "symbols", Json.createArrayBuilder(Collections.nCopies(7, c.pads().get(0))).build()));
            case "MpSchema" -> List.of(p("path", a(0, 0)), p("path", a(9)), p("path", "0,3,6"));
            default -> List.of(p("value", 0), p("value", 99), p("value", "1")); // MpCollecteurs
        };
    }

    /** Seules les molettes gardent leur code. */
    @Override boolean garde(Sequence.Config c) { return c.component().equals("MpMolettes"); }

    JsonValue saisie(Sequence.Config c, JsonObject p) { return logique.parseInput(c, p).orElseThrow(); }

    @Test
    void moletteSansChangementNeFaitRien() { // CL-05
        Sequence.Config c = config("cadenas du frigo");
        JsonValue v = Json.createValue("404"), but = Json.createValue("418");
        assertFalse(logique.hasEffect(c, v, saisie(c, p("code", "404"))));
        assertEquals("mettre le cadenas du frigo sur 418", logique.describe(c, but));
        assertEquals(Verdict.RATE, logique.judge(c, but, v, saisie(c, p("code", "500"))));
        assertTrue(logique.isSatisfied(c, but, but)); // déjà sur le but : validées toutes seules
    }

    @Test
    void envoiVideNeFaitRien() {
        Sequence.Config c = config("téléphone du support");
        assertFalse(logique.hasEffect(c, JsonValue.NULL, saisie(c, p("number", ""))));
        assertEquals("appeler le 3615 sur le téléphone du support", logique.describe(c, Json.createValue("3615")));
    }

    @Test
    void paveSelonSesTouches() {
        Sequence.Config hexa = config("pavé hexadécimal");
        assertTrue(logique.parseInput(hexa, p("code", "CAFE", "complete", true)).isPresent());
        assertTrue(logique.parseInput(hexa, p("code", "1234")).isEmpty()); // 2, 3 et 4 ne sont pas sur ce pavé
        assertTrue(logique.parseInput(config("digicode du local"), p("code", "2580")).isPresent());
    }

    @Test
    void terminalMotAMot() {
        Sequence.Config c = config("terminal de prod");
        JsonValue but = Json.createValue("git push --force");
        assertEquals("taper git push --force dans le terminal de prod", logique.describe(c, but));
        assertEquals(Verdict.RATE, logique.judge(c, but, JsonValue.NULL, saisie(c, p("command", "git push"))));
    }

    @Test
    void padsParLeursNoms() {
        Sequence.Config c = config("combo secret"); // triangle, rond, carré, étoile
        JsonValue but = a("triangle", "rond", "étoile");
        assertEquals("taper triangle, rond, étoile sur le combo secret", logique.describe(c, but));
        assertEquals(Optional.of(but), logique.parseInput(c, p("sequence", a(0, 1, 3), "symbols", but)));
        assertTrue(logique.parseInput(c, p("sequence", a(0, 1, 2), "symbols", but)).isEmpty()); // symbols ne suit pas sequence
    }

    @Test
    void schemaTraceExact() {
        Sequence.Config c = config("tableau blanc");
        JsonValue l = a(0, 3, 6, 7, 8);
        assertEquals("tracer un L sur le tableau blanc", logique.describe(c, l));
        assertEquals(Verdict.ATTEINT, logique.judge(c, l, JsonValue.NULL, saisie(c, p("path", a(0, 3, 6, 7, 8)))));
        assertEquals(Verdict.RATE, logique.judge(c, l, JsonValue.NULL, saisie(c, p("path", a(8, 7, 6, 3, 0))))); // à l'envers
    }

    @Test
    void collecteursDansLOrdre() {
        Sequence.Config c = config("tickets en attente"); // de 1 à 6
        JsonValue trois = Json.createValue(3);
        assertEquals("valider les tickets en attente de 1 à 6", logique.describe(c, JsonValue.TRUE));
        assertEquals(Verdict.EN_COURS, logique.judge(c, JsonValue.TRUE, trois, saisie(c, p("value", 3, "correct", true))));
        JsonValue faux = saisie(c, p("value", 5, "correct", true)); // correct refait par le serveur
        assertEquals(Verdict.RATE, logique.judge(c, JsonValue.TRUE, trois, faux));
        assertEquals(Json.createValue(1), logique.apply(c, trois, faux)); // une erreur remet le compte à 1
    }
}
