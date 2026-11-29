package miseenprod.web;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

/**
 * Les pages de l'application d'une seule page (REGLES.md § 9) : ces quatre adresses, même rafraîchies, renvoient
 * {@code index.html} (sortie de {@code nuxt generate}, mise dans le WAR par Maven), et le routeur de Nuxt affiche la
 * bonne page. Rien d'autre n'est renvoyé : les fichiers de {@code /_nuxt/} (polices comprises, L9) restent servis
 * tels quels, et une adresse inconnue donne 404.
 */
@WebServlet(urlPatterns = {"/jouer", "/arbitre", "/classement", "/bac-a-sable"})
public class Application extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        req.getRequestDispatcher("/index.html").forward(req, resp);
    }
}
