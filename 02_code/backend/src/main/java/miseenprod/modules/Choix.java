package miseenprod.modules;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonValue;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;
import java.util.stream.IntStream;

/**
 * Logique « choix » : une option parmi plusieurs (13, 25, 28, 29, 30, 31).
 * La valeur a une case par place réglable : une seule (position, port, disquette, direction), une par diode (25,
 * l'index de son état) ou une par fil (29, 1 = coupé).
 */
public final class Choix implements ComponentLogic<Choix.Config, List<Integer>, Choix.Pose, Choix.Pose> {

    /** Mettre l'option {@code option} à la place {@code place} ; option −1 = au repos (câble débranché, lecteur vide). */
    public record Pose(int place, int option) {}

    /**
     * @param noms noms lus dans le payload : options (13, 28, 30, 31), états des diodes (25) ou fils (29)
     * @param buts poses qu'un ordre peut demander, avec leur phrase
     */
    public record Config(Commande commande, List<String> noms, int places, Map<Pose, String> buts) {}

    static final Set<String> COMPOSANTS = Set.of("MpSelecteur", "MpDiodes", "MpCable", "MpFils", "MpDisquette", "MpJoystick");
    private static final Pose REPOS = new Pose(0, -1);

    @Override public String logic() { return "choix"; }

    @Override public Config config(JsonObject entry) {
        Commande c = Commande.lire(entry, COMPOSANTS);
        Map<Pose, String> buts = new LinkedHashMap<>(); // ordre fixe : même graine, même but
        switch (c.component()) {
            case "MpDiodes" -> {
                List<String> etats = c.noms("states", "name"), labels = c.textes("labels");
                int n = c.entier("count", 4);
                for (int d = 0; d < n; d++)
                    for (String e : c.retenus(etats)) buts.put(new Pose(d, etats.indexOf(e)), c.dire(e).replace("{d}", labels.get(d)));
                return new Config(c, etats, n, Collections.unmodifiableMap(buts));
            }
            case "MpFils" -> { // désigné par son numéro imprimé, avec la couleur en plus (REGLES.md § 3)
                List<String> fils = c.noms("wires", "name");
                for (String f : c.retenus(fils)) {
                    int i = fils.indexOf(f);
                    buts.put(new Pose(i, 1), c.phrase().replace("{v}", (i + 1) + " (" + f + ")"));
                }
                return new Config(c, fils, fils.size(), Collections.unmodifiableMap(buts));
            }
            default -> {
                List<String> noms = switch (c.component()) {
                    case "MpSelecteur" -> c.textes("options");
                    case "MpCable" -> c.noms("ports", "label");
                    case "MpDisquette" -> c.noms("disks", "label");
                    default -> c.textes("directions"); // MpJoystick
                };
                for (String o : c.retenus(noms)) buts.put(new Pose(0, noms.indexOf(o)), c.dire(o));
                return new Config(c, noms, 1, Collections.unmodifiableMap(buts));
            }
        }
    }

    @Override public JsonObject props(Config c) { return c.commande().props(); }

    @Override public List<Integer> initialValue(Config c, RandomGenerator rng) {
        return switch (c.commande().component()) {
            case "MpSelecteur" -> List.of(rng.nextInt(c.noms().size()));
            case "MpDiodes" -> IntStream.range(0, c.places()).mapToObj(i -> rng.nextInt(c.noms().size())).toList();
            case "MpFils" -> Collections.nCopies(c.places(), 0); // un fil coupé ne revient pas
            default -> List.of(-1); // câble au repos, lecteur vide, manche au centre
        };
    }

    @Override public JsonValue valueJson(Config c, List<Integer> v) {
        return switch (c.commande().component()) {
            case "MpJoystick" -> JsonValue.NULL; // le manche revient au centre : rien à recaler
            case "MpDiodes" -> Json.createArrayBuilder(v).build();
            case "MpFils" -> Json.createArrayBuilder(v.stream().map(x -> x == 1).toList()).build();
            default -> Json.createValue(v.get(0));
        };
    }

    @Override public Optional<Pose> parseInput(Config c, JsonObject p) {
        List<String> noms = c.noms();
        return switch (c.commande().component()) {
            case "MpSelecteur" -> option(p, "index", "option", noms).map(i -> new Pose(0, i));
            case "MpCable" -> repos(p, "port").or(() -> option(p, "port", "label", noms).map(i -> new Pose(0, i)));
            case "MpDisquette" -> repos(p, "index").or(() -> option(p, "index", "label", noms).map(i -> new Pose(0, i)));
            case "MpFils" -> option(p, "index", "name", noms).map(i -> new Pose(i, 1));
            case "MpDiodes" -> Commande.entier(p.get("index")).filter(i -> i >= 0 && i < c.places())
                    .flatMap(i -> Optional.of(noms.indexOf(p.getString("state", ""))).filter(s -> s >= 0).map(s -> new Pose(i, s)));
            default -> Optional.of(noms.indexOf(p.getString("direction", ""))).filter(i -> i >= 0).map(i -> new Pose(0, i));
        };
    }

    /** L'index {@code cle} existe et le nom qui l'accompagne ({@code champ}) est bien le sien. */
    private static Optional<Integer> option(JsonObject p, String cle, String champ, List<String> noms) {
        return Commande.entier(p.get(cle)).filter(i -> i >= 0 && i < noms.size() && noms.get(i).equals(p.getString(champ, null)));
    }

    /** {@code { port: -1 }} (câble débranché) ou {@code { index: -1 }} (lecteur vidé). */
    private static Optional<Pose> repos(JsonObject p, String cle) {
        return Commande.entier(p.get(cle)).filter(i -> i == -1).map(i -> REPOS);
    }

    @Override public List<Integer> apply(Config c, List<Integer> v, Pose i) {
        if (c.commande().component().equals("MpJoystick")) return v;
        List<Integer> a = new ArrayList<>(v);
        a.set(i.place(), i.option());
        return List.copyOf(a);
    }

    @Override public boolean hasEffect(Config c, List<Integer> v, Pose i) { return v.get(i.place()) != i.option(); }

    @Override public Pose randomGoal(Config c, List<Integer> v, RandomGenerator rng) {
        List<Pose> l = c.buts().keySet().stream().filter(b -> !isSatisfied(c, v, b)).toList();
        if (l.isEmpty()) throw new IllegalStateException(c.commande().label() + " : plus aucun but possible (fils tous coupés)");
        return l.get(rng.nextInt(l.size()));
    }

    /**
     * Un autre port, fil, disquette, diode ou direction est une erreur. Une autre position du sélecteur (il passe par
     * les crans d'à côté) et le retour au repos (débrancher avant de changer de port) : ni coche ni erreur.
     */
    @Override public Verdict judge(Config c, Pose but, List<Integer> before, Pose i) {
        if (i.equals(but)) return Verdict.ATTEINT;
        if (i.option() == -1 || c.commande().component().equals("MpSelecteur")) return Verdict.EN_COURS;
        return Verdict.RATE;
    }

    @Override public boolean isSatisfied(Config c, List<Integer> v, Pose but) { return v.get(but.place()) == but.option(); }

    @Override public String describe(Config c, Pose but) { return c.buts().get(but); }
}
