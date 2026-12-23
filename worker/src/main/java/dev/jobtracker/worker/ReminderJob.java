package dev.jobtracker.worker;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * One run of the worker: creates follow-up reminders for quiet applications and deletes expired
 * sessions. The whole run is one transaction, so it either fully happens or not at all.
 *
 * Running it twice in a row is safe (idempotent): a partial unique index allows only one open
 * automatic reminder per application, and inserts use ON CONFLICT DO NOTHING.
 */
public final class ReminderJob {

    /**
     * Active applications with the number of days since anything happened: the later of the
     * application's own update and its newest note. Applications that already got an automatic
     * reminder within their quiet period are skipped, so a reminder marked done isn't recreated
     * the next hour, but does come back if the silence continues.
     */
    private static final String CANDIDATES_SQL = """
            SELECT a.id, a.status, a.role_title, c.name AS company_name,
                   (current_date - greatest(a.updated_at, coalesce(max(n.created_at), a.updated_at))::date) AS quiet_days
            FROM applications a
            JOIN companies c ON c.id = a.company_id
            LEFT JOIN notes n ON n.application_id = a.id
            WHERE a.status IN ('applied', 'screening', 'interview')
            GROUP BY a.id, c.name
            """;

    private static final String RECENT_AUTO_REMINDER_SQL = """
            SELECT 1 FROM reminders
            WHERE application_id = ? AND source = 'auto' AND created_at > now() - make_interval(days => ?)
            """;

    private static final String INSERT_REMINDER_SQL = """
            INSERT INTO reminders (application_id, due_on, message, source)
            VALUES (?, ?, ?, 'auto')
            ON CONFLICT DO NOTHING
            """;

    private static final String DELETE_EXPIRED_SESSIONS_SQL = "DELETE FROM sessions WHERE expires_at < now()";

    public record Result(int remindersCreated, int sessionsDeleted) {}

    private record Candidate(int id, String status, String roleTitle, String companyName, long quietDays) {}

    private final FollowUpPolicy policy;

    public ReminderJob(FollowUpPolicy policy) {
        this.policy = policy;
    }

    public Result run(Connection connection, LocalDate today) throws SQLException {
        boolean autoCommit = connection.getAutoCommit();
        connection.setAutoCommit(false);
        try {
            int created = createReminders(connection, today);
            int deleted;
            try (PreparedStatement delete = connection.prepareStatement(DELETE_EXPIRED_SESSIONS_SQL)) {
                deleted = delete.executeUpdate();
            }
            connection.commit();
            return new Result(created, deleted);
        } catch (SQLException e) {
            connection.rollback();
            throw e;
        } finally {
            connection.setAutoCommit(autoCommit);
        }
    }

    private int createReminders(Connection connection, LocalDate today) throws SQLException {
        int created = 0;
        try (PreparedStatement recent = connection.prepareStatement(RECENT_AUTO_REMINDER_SQL);
             PreparedStatement insert = connection.prepareStatement(INSERT_REMINDER_SQL)) {
            for (Candidate candidate : loadCandidates(connection)) {
                var message = policy.reminderFor(
                        candidate.status(), candidate.quietDays(), candidate.roleTitle(), candidate.companyName());
                if (message.isEmpty()) {
                    continue;
                }

                recent.setInt(1, candidate.id());
                recent.setInt(2, policy.thresholdFor(candidate.status()).orElseThrow());
                try (ResultSet rs = recent.executeQuery()) {
                    if (rs.next()) {
                        continue;
                    }
                }

                insert.setInt(1, candidate.id());
                insert.setObject(2, today);
                insert.setString(3, truncate(message.get(), 500));
                created += insert.executeUpdate();
            }
        }
        return created;
    }

    private static List<Candidate> loadCandidates(Connection connection) throws SQLException {
        List<Candidate> candidates = new ArrayList<>();
        try (PreparedStatement select = connection.prepareStatement(CANDIDATES_SQL);
             ResultSet rs = select.executeQuery()) {
            while (rs.next()) {
                candidates.add(new Candidate(
                        rs.getInt("id"),
                        rs.getString("status"),
                        rs.getString("role_title"),
                        rs.getString("company_name"),
                        rs.getLong("quiet_days")));
            }
        }
        return candidates;
    }

    private static String truncate(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 1) + "…";
    }
}
