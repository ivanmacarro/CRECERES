package es.creceres;
import java.sql.*;
import java.util.*;
import org.springframework.stereotype.Service;
import static es.creceres.Models.*;
@Service
public class HistoryStore {
    private final List<History> memory=new ArrayList<>();
    private final String url=System.getenv("CRECERES_DB_URL");
    private boolean postgres(){return url!=null&&!url.isBlank();}
    private Connection connect() throws SQLException {return DriverManager.getConnection(url,System.getenv("CRECERES_DB_USER"),System.getenv("CRECERES_DB_PASSWORD"));}
    public synchronized List<History> list(String company){
        if(!postgres()) return memory.stream().filter(h->h.company().equalsIgnoreCase(company.strip())).toList();
        List<History> result=new ArrayList<>();
        try(Connection c=connect();PreparedStatement s=c.prepareStatement("SELECT company,speaker,topic_key,title FROM training_topics WHERE lower(company)=lower(?)")){
            s.setString(1,company.strip());
            try(ResultSet r=s.executeQuery()){while(r.next())result.add(new History(r.getString(1),r.getString(2),r.getString(3),r.getString(4)));}
            return result;
        }catch(SQLException e){throw new IllegalStateException("No se pudo consultar PostgreSQL",e);}
    }
    public synchronized void save(Save s){
        if(!postgres()){for(Topic t:s.plan().topics())memory.add(new History(s.plan().company().strip(),s.speaker(),t.key(),t.title()));return;}
        try(Connection c=connect();PreparedStatement q=c.prepareStatement("INSERT INTO training_topics(company,speaker,topic_key,title) VALUES(?,?,?,?)")){
            c.setAutoCommit(false);
            for(Topic t:s.plan().topics()){q.setString(1,s.plan().company().strip());q.setString(2,s.speaker());q.setString(3,t.key());q.setString(4,t.title());q.addBatch();}
            q.executeBatch();c.commit();
        }catch(SQLException e){throw new IllegalStateException("No se pudo guardar en PostgreSQL",e);}
    }
}