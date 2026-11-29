package miseenprod;

import static org.junit.jupiter.api.Assertions.assertEquals;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** Lit les exemples de 02_code/contrat/, les mêmes que le test TypeScript de l'app Nuxt. */
class ContratTest {

    static final Path CONTRAT = Path.of("..", "contrat");

    /** REGLES.md § 9, plus action, status et props (SPEC_COMPOSANTS.md § Validation), referee et admit (lot L7), waiting (lot L5). */
    static final Set<String> TYPES = Set.of(
            "join", "ready", "action", "panel", "order", "value", "status", "props", "feedback",
            "stage", "progress", "result", "snapshot", "setup", "openDemo", "skipToLaunch",
            "restartDemo", "resume", "pause", "abort", "penalty", "validate", "overview", "ping", "pong",
            "referee", "admit", "waiting");

    @Test
    void chaqueExempleSeLitEtPorteLeTypeDeSonFichier() throws IOException {
        Set<String> lus = new TreeSet<>();
        try (Stream<Path> files = Files.list(CONTRAT)) {
            for (Path f : files.filter(p -> p.toString().endsWith(".json")).toList()) {
                String nom = f.getFileName().toString().replaceFirst("\\.json$", "");
                try (JsonReader r = Json.createReader(Files.newBufferedReader(f))) {
                    JsonObject msg = r.readObject();
                    assertEquals(nom, msg.getString("type"), f.toString());
                }
                lus.add(nom);
            }
        }
        assertEquals(new TreeSet<>(TYPES), lus);
    }
}
