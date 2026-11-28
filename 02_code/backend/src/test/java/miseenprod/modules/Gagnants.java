package miseenprod.modules;

import jakarta.json.JsonObject;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Pour les robots du moteur (L6) : les gestes gagnants des tests de L3 et L4, par logique. Rien de plus. */
public final class Gagnants {

    private static final Map<String, LogiqueTest<?, ?, ?, ?>> TESTS = Stream.<LogiqueTest<?, ?, ?, ?>>of(
                    new AppuiTest(), new MaintienTest(), new RafaleTest(), new ViserTest(), new TimingTest(), new BasculeTest(),
                    new NombreTest(), new ChoixTest(), new VitesseTest(), new RelierTest(), new MultiReglageTest(), new SequenceTest())
            .collect(Collectors.toMap(t -> t.logique().logic(), t -> t));

    private Gagnants() {}

    /** Les payloads qui mènent du {@code value} au {@code goal} ; le premier est le geste à faire maintenant. */
    @SuppressWarnings("unchecked")
    public static List<JsonObject> pour(String logic, Object config, Object value, Object goal) {
        return ((LogiqueTest<Object, Object, Object, Object>) TESTS.get(logic)).gagnant(config, value, goal);
    }
}
