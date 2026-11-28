package miseenprod.modules;

import jakarta.json.JsonObject;
import java.util.List;

/** Rafale (05) : jauge pleine. */
class RafaleTest extends LogiqueTest<Commande, Void, Boolean, Boolean> {

    @Override ComponentLogic<Commande, Void, Boolean, Boolean> logique() { return Geste.RAFALE; }

    @Override List<JsonObject> gagnant(Commande c, Void v, Boolean but) { return List.of(p("full", true)); }

    @Override List<JsonObject> invalides(Commande c) { return List.of(p("full", false), p("full", "oui")); }

    @Override boolean garde(Commande c) { return false; }
}
