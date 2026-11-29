package miseenprod.web;

import jakarta.websocket.CloseReason;
import jakarta.websocket.OnClose;
import jakarta.websocket.OnError;
import jakarta.websocket.OnMessage;
import jakarta.websocket.OnOpen;
import jakarta.websocket.Session;
import jakarta.websocket.server.ServerEndpoint;
import java.util.concurrent.CompletableFuture;

/**
 * Le WebSocket du jeu, sur {@code /ws} (convention de L5) : une instance par connexion, qui ne fait que passer ce
 * qui arrive à la file de la partie ({@link Demarrage#dans}). Toutes les règles sont dans {@link Serveur}.
 */
@ServerEndpoint("/ws")
public class PointWs {

    /** Écrit à l'ouverture, lu par les fils du conteneur qui livrent les messages. */
    private volatile Serveur.Connexion c;

    @OnOpen
    public void ouvert(Session session) {
        session.setMaxTextMessageBufferSize(Demarrage.reglage("maxMessageBytes"));
        c = new Serveur.Connexion(new LienWs(session, Demarrage.reglage("sendQueueMax")));
        Demarrage.dans(s -> s.ouvrir(c));
    }

    @OnMessage
    public void message(String texte) {
        Demarrage.dans(s -> s.recevoir(c, texte));
    }

    @OnClose
    public void ferme() {
        Demarrage.dans(s -> s.fermer(c));
    }

    @OnError
    public void erreur(Throwable t) {
        Demarrage.dans(s -> s.fermer(c));
    }

    /** Envois asynchrones, un à la fois ({@link Envois}) ; les fermetures ne passent jamais par le fil de la partie. */
    private static final class LienWs implements Serveur.Lien {
        private final Session session;
        private final Envois envois;

        LienWs(Session session, int max) {
            this.session = session;
            envois = new Envois((texte, fini) -> session.getAsyncRemote().sendText(texte, r -> fini.run()), max,
                    () -> fermer(CloseReason.CloseCodes.TRY_AGAIN_LATER.getCode(), "File d'envoi pleine"));
        }

        @Override
        public void envoyer(String texte) {
            envois.ajouter(texte);
        }

        @Override
        public void fermer(int code, String raison) {
            // une connexion engorgée pourrait bloquer la fermeture : pas sur le fil de la partie
            CompletableFuture.runAsync(() -> {
                try {
                    session.close(new CloseReason(CloseReason.CloseCodes.getCloseCode(code), raison));
                } catch (Exception e) {
                    // déjà fermée
                }
            });
        }
    }
}
