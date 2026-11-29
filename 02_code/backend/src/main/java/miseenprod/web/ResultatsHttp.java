package miseenprod.web;

import static java.nio.charset.StandardCharsets.UTF_8;

import jakarta.json.JsonArray;
import jakarta.json.JsonException;
import jakarta.json.JsonStructure;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import miseenprod.results.Resultats;

/**
 * Les résultats validés pour la page {@code /classement} (lot L10, REGLES.md § 9 : un serveur par poste, le classement
 * commun en important les fichiers des autres). Tout passe par la file de la partie ({@link Demarrage#demander}).
 *
 * <ul>
 *   <li>{@code GET} sans code : le classement public, trié (REGLES.md § 4), sans prénoms ni graine ;
 *   <li>{@code GET} avec l'en-tête {@value #CODE} : l'export complet, {@code resultats-<poste>.json} ;
 *   <li>{@code POST} avec le code : importe un fichier exporté (au plus {@code importMaxBytes}), répond
 *       {@code {added, known}}.
 * </ul>
 *
 * Code faux : 403, avec le même délai entre deux essais que la page arbitre.
 */
@WebServlet(urlPatterns = "/resultats")
public class ResultatsHttp extends HttpServlet {

    static final String CODE = "X-Code-Arbitre";

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String code = req.getHeader(CODE);
        JsonArray a = Demarrage.demander(s -> code == null ? s.classement() : s.exporter(code));
        if (a == null) {
            texte(resp, 403, "Code arbitre refusé");
            return;
        }
        if (code != null) resp.setHeader("Content-Disposition", "attachment; filename=\"resultats-" + Demarrage.poste().replaceAll("[^\\w.-]", "_") + ".json\"");
        json(resp, a);
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        String code = req.getHeader(CODE);
        if (code == null) {
            texte(resp, 403, "Code arbitre refusé");
            return;
        }
        int max = Demarrage.reglage("importMaxBytes");
        byte[] corps = req.getInputStream().readNBytes(max + 1);
        if (corps.length > max) {
            texte(resp, 413, "Fichier trop gros (plus de " + max + " octets)");
            return;
        }
        JsonArray a;
        try {
            a = Resultats.lire(new String(corps, UTF_8));
        } catch (JsonException e) {
            texte(resp, 400, "Ce n'est pas un fichier de résultats (un tableau JSON)");
            return;
        }
        try {
            var r = Demarrage.demander(s -> s.importer(code, a));
            if (r == null) texte(resp, 403, "Code arbitre refusé");
            else json(resp, r);
        } catch (IllegalArgumentException e) {
            texte(resp, 400, "Fichier refusé, rien n'est importé : " + e.getMessage());
        }
    }

    private static void json(HttpServletResponse resp, JsonStructure j) throws IOException {
        resp.setContentType("application/json");
        resp.setCharacterEncoding("UTF-8");
        resp.setHeader("Cache-Control", "no-store");
        resp.getWriter().write(j.toString());
    }

    private static void texte(HttpServletResponse resp, int statut, String message) throws IOException {
        resp.setStatus(statut);
        resp.setContentType("text/plain");
        resp.setCharacterEncoding("UTF-8");
        resp.getWriter().write(message);
    }
}
