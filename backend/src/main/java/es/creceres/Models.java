package es.creceres;
import java.util.List;
import java.util.Map;
public class Models {
    public record Brief(String company,String sector,String website,String context){}
    public record Fact(String text,String source){}
    public record Question(String id,String text){}
    public record Research(String mode,List<Fact> facts,List<String> hypotheses,List<Question> questions){}
    public record Input(Brief brief,Research research,Map<String,String> answers){}
    public record Topic(String key,String title,String reason,String example){}
    public record Plan(String mode,String company,List<Topic> topics,List<String> nextSteps){}
    public record History(String company,String speaker,String key,String title){}
    public record Save(Plan plan,String speaker){}
    public record Overlap(String key,String title,String previousSpeaker,String previousTitle){}
}