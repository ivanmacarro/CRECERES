package es.creceres;

import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.support.DependencyInjectionTestExecutionListener;

import static es.creceres.Models.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestExecutionListeners(DependencyInjectionTestExecutionListener.class)
class ApiIntegrationTest {
    @Autowired
    private TestRestTemplate http;

    private <T> T post(String path, Object body, Class<T> type) {
        var response = http.postForEntity("/api/" + path, body, type);
        assertEquals(HttpStatus.OK, response.getStatusCode(), path);
        assertNotNull(response.getBody(), path);
        return response.getBody();
    }

    @Test
    void manualPromptsAndDemoShareReviewedHistory() {
        String company = "Demo-" + UUID.randomUUID();
        var brief = new Brief(company, "Comercio", "", "");
        var prompt = post("research/prompt", brief, JsonNode.class);
        assertTrue(prompt.path("prompt").asText().contains(company));

        var research = post("research/demo", brief, Research.class);
        assertEquals("demo", research.mode());
        var answers = research.questions().stream()
                .collect(Collectors.toMap(Question::id, question -> "Preparar pedidos"));
        var input = new Input(brief, research, answers);
        var plan = post("plan/demo", input, Plan.class);
        assertEquals("demo", plan.mode());
        assertEquals(company, plan.company());
        assertFalse(plan.topics().isEmpty());
        var before = post("plan/review", plan, JsonNode.class).required("overlaps");
        assertTrue(before.isArray() && before.isEmpty());

        var saved = post("history", new Save(plan, "Ana"), JsonNode.class);
        assertTrue(saved.path("saved").asBoolean());
        var rows = http.getForObject("/api/history?company={company}", History[].class, company);
        assertNotNull(rows);
        assertEquals(plan.topics().size(), rows.length);
        assertTrue(Arrays.stream(rows).allMatch(row -> row.company().equals(company)
                && row.speaker().equals("Ana")));
        var after = post("plan/review", plan, JsonNode.class).required("overlaps");
        assertEquals(rows.length, after.size());
        assertEquals("Ana", after.get(0).path("previousSpeaker").asText());
        var nextPrompt = post("plan/prompt", input, JsonNode.class);
        assertTrue(nextPrompt.path("prompt").asText().contains(rows[0].key()));
    }

    @Test
    void rejectsIncompleteInterviewOverHttp() {
        var brief = new Brief("Demo", "Comercio", "", "");
        var research = post("research/demo", brief, Research.class);
        var incomplete = new Input(brief, research, Map.of());
        var response = http.postForEntity("/api/plan/prompt", incomplete, String.class);
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }
}
