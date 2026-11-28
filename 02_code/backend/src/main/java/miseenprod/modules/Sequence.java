package miseenprod.modules;

import jakarta.json.Json;
import jakarta.json.JsonArray;
import jakarta.json.JsonArrayBuilder;
import jakarta.json.JsonNumber;
import jakarta.json.JsonObject;
import jakarta.json.JsonString;
import jakarta.json.JsonValue;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;

/**
 * Logique « séquence » : un code, un numéro, une commande, une suite ou un tracé exacts, envoyés d'un geste
 * (16 molettes, 17 cadran, 21 pavé, 22 terminal, 26 pads, 32 schéma), ou les collecteurs pressés de 1 à N (35).
 * Entrée, but et valeur restent en JSON, dans la forme du payload : {@code "427"}, {@code ["triangle","rond"]},
 * {@code [0,3,6]}. La valeur est le code des molettes, le prochain nombre des collecteurs, {@code null} ailleurs
 * (le composant vide sa saisie après l'envoi).
 */
public final class Sequence implements ComponentLogic<Sequence.Config, JsonValue, JsonValue, JsonValue> {

    /**
     * @param buts   buts possibles → leur phrase ; un seul pour les collecteurs : {@code true}
     * @param valide vrai si la saisie peut sortir du composant (chiffres, touches, mots, pads, points)
     * @param pads   nom de chaque pad (26), vide ailleurs
     */
    public record Config(Commande commande, Map<JsonValue, String> buts, Predicate<JsonValue> valide, List<String> pads) {
        String component() { return commande.component(); }
    }

    /** Le champ du payload qui porte la saisie. */
    static final Map<String, String> CHAMPS = Map.of("MpMolettes", "code", "MpCadran", "number", "MpPave", "code",
            "MpTerminal", "command", "MpPads", "sequence", "MpSchema", "path", "MpCollecteurs", "value");
    private static final List<String> CHIFFRES = List.of("1", "2", "3", "4", "5", "6", "7", "8", "9", "0");

    @Override public String logic() { return "séquence"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, CHAMPS.keySet());
        List<String> pads = c.component().equals("MpPads") ? c.noms("pads", "name") : List.of();
        Predicate<JsonValue> valide = switch (c.component()) { // défauts : ceux des composants Vue
            case "MpMolettes" -> texte(s -> s.length() == c.entier("wheels", 3) && s.chars().allMatch(ch -> ch >= '0' && ch <= '9'));
            case "MpCadran" -> {
                List<String> chiffres = c.props().containsKey("digits") ? c.textes("digits") : CHIFFRES;
                yield texte(s -> s.length() <= c.entier("maxDigits", 4) && lettres(s).allMatch(chiffres::contains));
            }
            case "MpPave" -> {
                List<String> touches = c.props().containsKey("keys")
                        ? c.props().getJsonArray("keys").stream().flatMap(l -> l.asJsonArray().getValuesAs(JsonString::getString).stream()).toList()
                        : CHIFFRES;
                String efface = c.props().getString("clearKey", "⌫"), ok = c.props().getString("okKey", "✓");
                yield texte(s -> s.length() <= c.entier("length", 4)
                        && lettres(s).allMatch(k -> touches.contains(k) && !k.equals(efface) && !k.equals(ok)));
            }
            case "MpTerminal" -> {
                List<String> mots = c.textes("words");
                yield texte(s -> Arrays.stream(s.split(" ", -1)).allMatch(mots::contains));
            }
            case "MpPads" -> v -> v instanceof JsonArray a && a.size() <= c.entier("maxLength", 6)
                    && a.stream().allMatch(x -> x instanceof JsonString s && pads.contains(s.getString()));
            case "MpSchema" -> v -> v instanceof JsonArray a && a.stream().distinct().count() == a.size()
                    && a.stream().allMatch(x -> Commande.entier(x).filter(k -> k >= 0 && k < c.entier("rows", 3) * c.entier("cols", 3)).isPresent());
            default -> v -> Commande.entier(v).filter(k -> k >= 1 && k <= c.entier("count", 10)).isPresent(); // MpCollecteurs
        };
        Map<JsonValue, String> buts = new LinkedHashMap<>(); // ordre fixe : même graine, même but
        if (c.component().equals("MpCollecteurs")) buts.put(JsonValue.TRUE, c.phrase());
        else if (entry.containsKey("values")) for (JsonValue v : entry.getJsonArray("values")) {
            JsonValue but = v instanceof JsonObject o ? o.get("value") : v;
            String say = v instanceof JsonObject o ? o.getString("say") : dit(but);
            if (!valide.test(but)) throw new IllegalArgumentException(c.label() + " : but " + but + " impossible à saisir");
            buts.put(but, c.phrase().replace("{v}", say));
        }
        if (buts.isEmpty()) throw new IllegalArgumentException(c.label() + " : values obligatoire");
        return new Config(c, Collections.unmodifiableMap(buts), valide, pads);
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    /** Molettes sur un code au hasard ; collecteurs à 1. */
    @Override public JsonValue initialValue(Config c, RandomGenerator rng) {
        return switch (c.component()) {
            case "MpMolettes" -> Json.createValue(IntStream.range(0, c.commande().entier("wheels", 3))
                    .mapToObj(i -> String.valueOf(rng.nextInt(10))).collect(Collectors.joining()));
            case "MpCollecteurs" -> Json.createValue(1);
            default -> JsonValue.NULL;
        };
    }

    @Override public JsonValue valueJson(Config c, JsonValue v) { return v; }

    @Override public Optional<JsonValue> parseInput(Config c, JsonObject p) {
        JsonValue v = p.get(CHAMPS.get(c.component()));
        if (c.component().equals("MpPads")) v = nomsJoues(c, v, p.get("symbols"));
        return Optional.ofNullable(v).filter(c.valide());
    }

    @Override public JsonValue apply(Config c, JsonValue v, JsonValue i) {
        return switch (c.component()) {
            case "MpMolettes" -> i;
            case "MpCollecteurs" -> Json.createValue(bonAppui(v, i) && entier(i) < c.commande().entier("count", 10) ? entier(i) + 1 : 1);
            default -> v;
        };
    }

    /** ✓ sans rien saisi, ou molettes envoyées sans changement (CL-05) : rien. */
    @Override public boolean hasEffect(Config c, JsonValue v, JsonValue i) {
        if (c.component().equals("MpMolettes")) return !i.equals(v);
        return !(i instanceof JsonString s && s.getString().isEmpty()) && !(i instanceof JsonArray a && a.isEmpty());
    }

    @Override public JsonValue randomGoal(Config c, JsonValue v, RandomGenerator rng) {
        List<JsonValue> l = c.buts().keySet().stream().filter(b -> !isSatisfied(c, v, b)).toList();
        return l.get(rng.nextInt(l.size()));
    }

    /**
     * Collecteurs : un bon appui, ni coche ni erreur, le dernier atteint le but ; un mauvais est une erreur (et remet
     * à 1). Ailleurs : la saisie exacte, sinon une erreur.
     */
    @Override public Verdict judge(Config c, JsonValue but, JsonValue before, JsonValue i) {
        if (!c.component().equals("MpCollecteurs")) return i.equals(but) ? Verdict.ATTEINT : Verdict.RATE;
        if (!bonAppui(before, i)) return Verdict.RATE;
        return entier(i) == c.commande().entier("count", 10) ? Verdict.ATTEINT : Verdict.EN_COURS;
    }

    /** Seules les molettes gardent leur code : déjà sur le but, elles sont validées toutes seules. */
    @Override public boolean isSatisfied(Config c, JsonValue v, JsonValue but) {
        return c.component().equals("MpMolettes") && v.equals(but);
    }

    @Override public String describe(Config c, JsonValue but) { return c.buts().get(but); }

    /** Les noms des pads tapés ({@code sequence}), s'ils sont bien ceux que dit {@code symbols} ; sinon null. */
    private static JsonValue nomsJoues(Config c, JsonValue sequence, JsonValue symbols) {
        if (!(sequence instanceof JsonArray a)) return null;
        JsonArrayBuilder noms = Json.createArrayBuilder();
        for (JsonValue x : a) {
            Optional<Integer> k = Commande.entier(x).filter(i -> i >= 0 && i < c.pads().size());
            if (k.isEmpty()) return null;
            noms.add(c.pads().get(k.get()));
        }
        JsonArray l = noms.build();
        return l.equals(symbols) ? l : null;
    }

    private static boolean bonAppui(JsonValue prochain, JsonValue i) { return entier(i) == entier(prochain); }

    private static int entier(JsonValue v) { return ((JsonNumber) v).intValue(); }

    private static Predicate<JsonValue> texte(Predicate<String> p) { return v -> v instanceof JsonString s && p.test(s.getString()); }

    private static Stream<String> lettres(String s) { return s.codePoints().mapToObj(Character::toString); }

    /** Ce que la phrase dit d'un but : le texte, ou les noms des pads séparés par « , ». */
    private static String dit(JsonValue but) {
        return but instanceof JsonArray a ? a.stream().map(Commande::texte).collect(Collectors.joining(", ")) : Commande.texte(but);
    }
}
