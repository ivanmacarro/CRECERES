package es.creceres;

import java.sql.*;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Service;

import static es.creceres.Models.*;

@Service
public class HistoryStore {
    private final List<History> memory = new ArrayList<>();
    private final String url = System.getenv("CRECERES_DB_URL");

    private boolean postgres() {
        return url != null && !url.isBlank();
    }

    private Connection connect() throws SQLException {
        return DriverManager.getConnection(url, System.getenv("CRECERES_DB_USER"),
                System.getenv("CRECERES_DB_PASSWORD"));
    }

    public synchronized List<History> list(String company) {
        String name = company.strip();
        if (!postgres()) {
            return memory.stream().filter(row -> row.company().equalsIgnoreCase(name)).toList();
        }

        String sql = """
                SELECT company, speaker, topic_key, title
                FROM training_topics WHERE lower(company) = lower(?) ORDER BY id
                """;
        List<History> result = new ArrayList<>();
        try (Connection connection = connect();
             PreparedStatement query = connection.prepareStatement(sql)) {
            query.setString(1, name);
            try (ResultSet rows = query.executeQuery()) {
                while (rows.next()) {
                    result.add(new History(rows.getString(1), rows.getString(2),
                            rows.getString(3), rows.getString(4)));
                }
            }
            return result;
        } catch (SQLException error) {
            throw new IllegalStateException("No se pudo consultar PostgreSQL", error);
        }
    }

    public synchronized void save(Save request) {
        String company = request.plan().company().strip();
        String speaker = request.speaker().strip();
        List<History> rows = request.plan().topics().stream()
                .map(topic -> new History(company, speaker, topic.key().strip(), topic.title()))
                .toList();
        if (!postgres()) {
            memory.addAll(rows);
            return;
        }

        String sql = "INSERT INTO training_topics(company, speaker, topic_key, title) VALUES (?,?,?,?)";
        try (Connection connection = connect();
             PreparedStatement insert = connection.prepareStatement(sql)) {
            connection.setAutoCommit(false);
            try {
                for (History row : rows) {
                    insert.setString(1, row.company());
                    insert.setString(2, row.speaker());
                    insert.setString(3, row.key());
                    insert.setString(4, row.title());
                    insert.addBatch();
                }
                insert.executeBatch();
                connection.commit();
            } catch (SQLException error) {
                try {
                    connection.rollback();
                } catch (SQLException rollbackError) {
                    error.addSuppressed(rollbackError);
                }
                throw error;
            }
        } catch (SQLException error) {
            throw new IllegalStateException("No se pudo guardar en PostgreSQL", error);
        }
    }
}
