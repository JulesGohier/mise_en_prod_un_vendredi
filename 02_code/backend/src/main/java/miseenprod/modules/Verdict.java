package miseenprod.modules;

/** Jugement d'une entrée par rapport au but d'un ordre. */
public enum Verdict {
    /** Le but est atteint : l'action se coche. */
    ATTEINT,
    /** Bon pas, but pas encore atteint (relier 34, collecteurs 35) : ni coche, ni erreur. */
    EN_COURS,
    /** Mauvaise entrée : erreur, pénalité décidée par le moteur. */
    RATE
}
