package es.creceres;
import org.junit.jupiter.api.Test;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static es.creceres.Models.*;
class FlowTest {
 @Test void demoAndOverlap(){
  var store=new HistoryStore();var research=new ResearchService(new ObjectMapper());var planner=new PlanService(new ObjectMapper(),store);
  var b=new Brief("Demo-"+UUID.randomUUID(),"Comercio","","");var r=research.demo(b);
  Map<String,String> answers=new HashMap<>();for(var q:r.questions())answers.put(q.id(),"Tarea ficticia");
  var p=planner.demo(new Input(b,r,answers));assertFalse(p.topics().isEmpty());assertTrue(planner.review(p).isEmpty());
  store.save(new Save(p,"Ana"));assertEquals(p.topics().size(),planner.review(p).size());
 }
}