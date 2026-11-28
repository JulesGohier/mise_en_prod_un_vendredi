package miseenprod.modules;

import jakarta.json.JsonObject;
import java.util.List;

/** Viser (11) : point recentré ({@code locked}), à refaire à chaque ordre. */
class ViserTest extends LogiqueTest<Commande, Void, Boolean, Boolean> {

    @Override ComponentLogic<Commande, Void, Boolean, Boolean> logique() { return Geste.VISER; }

    @Override List<JsonObject> gagnant(Commande c, Void v, Boolean but) { return List.of(p("locked", true)); }

    @Override List<JsonObject> invalides(Commande c) { return List.of(p("locked", false), p("locked", "true")); }

    @Override boolean garde(Commande c) { return false; }
}
