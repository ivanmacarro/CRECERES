package es.creceres;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static es.creceres.Models.*;
import static org.junit.jupiter.api.Assertions.*;

class ApiTest {
    private final HistoryStore history = new HistoryStore();
    private final ObjectMapper json = new ObjectMapper();
    private final Api api = new Api(new ResearchService(json), new PlanService(json, history), history);
    private final String company = "Demo-" + UUID.randomUUID();
    private final Brief brief = new Brief(company, "Comercio", "", "");
    private final List<Question> questions = List.of(new Question("tasks", "¿Qué tarea repetís?"));
    private final Map<String, String> answers = Map.of("tasks", "Preparar pedidos");
    private final Topic topic = new Topic("pedidos", "Pedidos", "Reducir errores", "Revisar un pedido");

    private void badRequest(Runnable action) {
        var error = assertThrows(ResponseStatusException.class, action::run);
        assertEquals(HttpStatus.BAD_REQUEST, error.getStatusCode());
    }

    @Test
    void rejectsInvalidResearchAndMissingAnswers() {
        var unknown = new Research("otro", List.of(), List.of(), questions);
        var missingSource = new Research("external", List.of(new Fact("Dato", " ")), List.of(), questions);
        var invalidHypothesis = new Research("external", List.of(), Collections.singletonList(null), questions);
        var valid = new Research("external", List.of(), List.of(), questions);
        badRequest(() -> api.planDemo(new Input(brief, unknown, answers)));
        badRequest(() -> api.planDemo(new Input(brief, missingSource, answers)));
        badRequest(() -> api.planDemo(new Input(brief, invalidHypothesis, answers)));
        badRequest(() -> api.planDemo(new Input(brief, valid, Map.of())));
        assertEquals(company, api.planDemo(new Input(brief, valid, answers)).company());
    }

    @Test
    void invalidPlansLeaveHistoryEmpty() {
        var invalid = new Plan("external", company, List.of(topic), Collections.singletonList(null));
        var duplicate = new Topic(" PEDIDOS ", "Otro título", "Motivo", "Ejemplo");
        var repeated = new Plan("external", company, List.of(topic, duplicate), List.of());
        badRequest(() -> api.review(invalid));
        badRequest(() -> api.save(new Save(invalid, "Ana")));
        badRequest(() -> api.save(new Save(repeated, "Ana")));
        assertTrue(api.history(company).isEmpty());
    }

    @Test
    void sameKeyWithNewTitleOnlyMatchesWithinCompany() {
        var first = new Plan("external", company, List.of(topic), List.of());
        badRequest(() -> api.save(new Save(first, " ")));
        assertEquals(Map.of("saved", true), api.save(new Save(first, " Ana ")));
        var renamed = new Topic("pedidos", "Gestión de pedidos", "Motivo", "Ejemplo");
        var second = new Plan("external", " " + company.toUpperCase(java.util.Locale.ROOT) + " ",
                List.of(renamed), List.of());
        var expected = new Overlap("pedidos", renamed.title(), "Ana", topic.title());
        assertEquals(List.of(expected), api.review(second).get("overlaps"));
        var other = new Plan("external", company + "-otra", List.of(renamed), List.of());
        assertEquals(List.of(), api.review(other).get("overlaps"));
    }
}
