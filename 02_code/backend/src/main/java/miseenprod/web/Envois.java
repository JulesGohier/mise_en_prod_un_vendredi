package miseenprod.web;

import java.util.ArrayDeque;

/**
 * La file d'envoi d'une connexion (REGLES.md § 9 « Envois en file ») : un message à la fois, dans l'ordre, sans
 * jamais bloquer le fil de la partie. Un poste qui n'avale plus rien voit sa file plafonner : {@code trop} le coupe,
 * il se reconnecte et reçoit un snapshot.
 */
final class Envois {

    /** Commence l'envoi d'un texte ; {@code fini} est appelé quand il est parti, ou a échoué. */
    interface Envoi {
        void envoyer(String texte, Runnable fini);
    }

    private final Envoi envoi;
    private final int max;
    private final Runnable trop;
    private final ArrayDeque<String> file = new ArrayDeque<>();
    private boolean enCours, plein;

    Envois(Envoi envoi, int max, Runnable trop) {
        this.envoi = envoi;
        this.max = max;
        this.trop = trop;
    }

    void ajouter(String texte) {
        boolean demarrer = false, couper = false;
        synchronized (this) {
            if (plein) return;
            if (file.size() >= max) {
                plein = couper = true;
                file.clear();
            } else {
                file.add(texte);
                demarrer = !enCours;
                enCours = true;
            }
        }
        if (couper) trop.run();
        else if (demarrer) suivant();
    }

    private void suivant() {
        String texte;
        synchronized (this) {
            texte = file.poll();
            if (texte == null) {
                enCours = false;
                return;
            }
        }
        try {
            envoi.envoyer(texte, this::suivant);
        } catch (RuntimeException e) {
            suivant(); // connexion déjà fermée : ce message est perdu, le snapshot recalera tout
        }
    }
}
