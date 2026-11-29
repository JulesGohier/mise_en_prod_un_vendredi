package miseenprod.engine;

import jakarta.json.JsonObject;
import java.util.List;
import miseenprod.engine.GameState.Module;

/**
 * Pour les tests du serveur (L7), qui jouent à travers le WebSocket : les gestes que feraient les robots de L6
 * ({@link Partie#todo}, {@link Partie#win}) sur cet état. Test seulement : main/engine n'a pas changé.
 */
public final class Robots {

    /** Un geste gagnant : sur ce module, de cette place. */
    public record Geste(String seat, String module, JsonObject payload) {}

    private Robots() {}

    /** Un geste par action que demandent les ordres en cours (la première non cochée d'un ordre numéroté). */
    public static List<Geste> gestes(GameState s) {
        Partie p = new Partie();
        p.s = s;
        return p.todo().stream().map(t -> {
            Module m = p.module(t.line());
            return new Geste(m.seat, m.id, p.win(m, t.line().goal));
        }).toList();
    }

    /** Le temps du moteur, en ms (CL-04 : pas deux gestes sur un module en moins de 300 ms). */
    public static int maintenant(GameState s) {
        return s.now;
    }
}
