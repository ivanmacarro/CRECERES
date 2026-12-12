package es.creceres;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import static es.creceres.Models.*;

@RestController
@RequestMapping("/api")
public class Api {
    private final ResearchService research;
    private final PlanService plan;
    private final HistoryStore history;

    public Api(ResearchService research, PlanService plan, HistoryStore history) {
        this.research = research;
        this.plan = plan;
        this.history = history;
    }

    private void require(boolean valid, String message) {
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }

    private boolean text(String value) {
        return value != null && !value.isBlank();
    }

    private void validateMode(String mode) {
        require("demo".equals(mode) || "external".equals(mode), "El modo debe ser demo o external");
    }

    private void validateBrief(Brief brief) {
        require(brief != null && text(brief.company()) && text(brief.sector()),
                "Indica empresa y sector");
    }

    private void validateInput(Input input) {
        require(input != null, "Faltan los datos de la entrevista");
        validateBrief(input.brief());
        Research result = input.research();
        require(result != null, "Falta la investigación");
        validateMode(result.mode());
        require(result.facts() != null && result.facts().stream()
                .allMatch(fact -> fact != null && text(fact.text()) && text(fact.source())),
                "Cada hecho debe incluir texto y fuente");
        require(result.hypotheses() != null && result.hypotheses().stream().allMatch(this::text),
                "Revisa las hipótesis");
        require(result.questions() != null && !result.questions().isEmpty(), "Faltan preguntas");

        Set<String> ids = new HashSet<>();
        for (Question question : result.questions()) {
            require(question != null && text(question.id()) && text(question.text()) && ids.add(question.id()),
                    "Cada pregunta necesita texto y un identificador único");
        }
        require(input.answers() != null && ids.equals(input.answers().keySet())
                && input.answers().values().stream().allMatch(this::text),
                "Debe haber una respuesta por pregunta");
    }

    private void validatePlan(Plan result) {
        require(result != null && text(result.company()), "Falta la empresa del esquema");
        validateMode(result.mode());
        require(result.topics() != null && !result.topics().isEmpty(), "Faltan temas");
        require(result.nextSteps() != null && result.nextSteps().stream().allMatch(this::text),
                "Revisa los próximos pasos");

        Set<String> keys = new HashSet<>();
        for (Topic topic : result.topics()) {
            require(topic != null && text(topic.key()) && text(topic.title())
                    && text(topic.reason()) && text(topic.example()), "Hay un tema incompleto");
            String key = PlanService.key(topic.key());
            require(!key.isEmpty() && keys.add(key), "Hay claves de tema repetidas o no válidas");
        }
    }

    @PostMapping("/research/prompt")
    public Map<String, String> researchPrompt(@RequestBody Brief brief) throws Exception {
        validateBrief(brief);
        return Map.of("prompt", research.prompt(brief));
    }

    @PostMapping("/research/demo")
    public Research researchDemo(@RequestBody Brief brief) {
        validateBrief(brief);
        return research.demo(brief);
    }

    @PostMapping("/plan/prompt")
    public Map<String, String> planPrompt(@RequestBody Input input) throws Exception {
        validateInput(input);
        return Map.of("prompt", plan.prompt(input));
    }

    @PostMapping("/plan/demo")
    public Plan planDemo(@RequestBody Input input) {
        validateInput(input);
        return plan.demo(input);
    }

    @PostMapping("/plan/review")
    public Map<String, Object> review(@RequestBody Plan result) {
        validatePlan(result);
        return Map.of("overlaps", plan.review(result));
    }

    @PostMapping("/history")
    public Map<String, Boolean> save(@RequestBody Save request) {
        require(request != null && text(request.speaker()), "Indica el ponente");
        validatePlan(request.plan());
        history.save(request);
        return Map.of("saved", true);
    }

    @GetMapping("/history")
    public List<History> history(@RequestParam("company") String company) {
        require(text(company), "Indica la empresa");
        return history.list(company);
    }
}
