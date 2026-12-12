package es.creceres;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static es.creceres.Models.*;
@RestController
@RequestMapping("/api")
public class Api {
    private final ResearchService research; private final PlanService plan; private final HistoryStore history;
    public Api(ResearchService research,PlanService plan,HistoryStore history){this.research=research;this.plan=plan;this.history=history;}
    private void require(boolean valid){if(!valid)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Datos inválidos o incompletos");}
    private boolean text(String s){return s!=null&&!s.isBlank();}
    private void brief(Brief b){require(b!=null&&text(b.company())&&text(b.sector()));}
    private void input(Input i){
        require(i!=null);brief(i.brief());Research r=i.research();
        require(r!=null&&r.questions()!=null&&!r.questions().isEmpty()&&r.facts()!=null&&r.hypotheses()!=null&&i.answers()!=null);
        Set<String> ids=new HashSet<>();
        for(Question q:r.questions()){require(q!=null&&text(q.id())&&text(q.text())&&ids.add(q.id()));}
        require(ids.equals(i.answers().keySet())&&i.answers().values().stream().allMatch(this::text));
    }
    private void validPlan(Plan p){
        require(p!=null&&text(p.company())&&p.topics()!=null&&!p.topics().isEmpty()&&p.nextSteps()!=null&&("demo".equals(p.mode())||"external".equals(p.mode())));
        Set<String> keys=new HashSet<>();
        for(Topic t:p.topics())require(t!=null&&text(t.key())&&text(t.title())&&text(t.reason())&&text(t.example())&&keys.add(t.key().strip().toLowerCase(Locale.ROOT)));
    }
    @PostMapping("/research/prompt") public Map<String,String> researchPrompt(@RequestBody Brief b)throws Exception{brief(b);return Map.of("prompt",research.prompt(b));}
    @PostMapping("/research/demo") public Research researchDemo(@RequestBody Brief b){brief(b);return research.demo(b);}
    @PostMapping("/plan/prompt") public Map<String,String> planPrompt(@RequestBody Input i)throws Exception{input(i);return Map.of("prompt",plan.prompt(i));}
    @PostMapping("/plan/demo") public Plan planDemo(@RequestBody Input i){input(i);return plan.demo(i);}
    @PostMapping("/plan/review") public Map<String,Object> review(@RequestBody Plan p){validPlan(p);return Map.of("overlaps",plan.review(p));}
    @PostMapping("/history") public Map<String,Boolean> save(@RequestBody Save s){require(s!=null&&text(s.speaker()));validPlan(s.plan());history.save(s);return Map.of("saved",true);}
    @GetMapping("/history") public List<History> history(@RequestParam String company){require(text(company));return history.list(company);}
}