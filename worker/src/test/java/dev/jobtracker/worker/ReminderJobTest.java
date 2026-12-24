package dev.jobtracker.worker;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Runs the job against a real Postgres database built from the API's own migrations, so the
 * worker is tested against exactly the schema it runs on in production.
 * Needs WORKER_TEST_DATABASE_URL pointing to a database whose name ends in _test; skipped otherwise.
 */
class ReminderJobTest {

    private static final LocalDate TODAY = LocalDate.of(2027, 1, 10);
    private Connection db;

    @BeforeEach
    void setUp() throws Exception {
        String url = System.getenv("WORKER_TEST_DATABASE_URL");
        assumeTrue(url != null && !url.isBlank(), "WORKER_TEST_DATABASE_URL not set");
        assumeTrue(url.endsWith("_test"), "Refusing to use a database whose name doesn't end in _test");

        DatabaseUrl parsed = DatabaseUrl.parse(url);
        db = DriverManager.getConnection(parsed.jdbcUrl(), parsed.properties());
        exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
        for (String migration : migrations()) {
            for (String statement : migration.split("--> statement-breakpoint")) {
                if (!statement.isBlank()) exec(statement);
            }
        }
        exec("INSERT INTO users (email, password_hash) VALUES ('dor@example.com', 'x')");
        exec("INSERT INTO companies (user_id, name) VALUES (1, 'Monday.com')");
    }

    @AfterEach
    void tearDown() throws SQLException {
        if (db != null) db.close();
    }

    @Test
    void remindsAboutQuietApplicationsOnly() throws Exception {
        int quiet = application("applied", 8);
        application("applied", 2);
        int quietInterview = application("interview", 4);
        application("offer", 30);

        ReminderJob.Result result = job().run(db, TODAY);

        assertEquals(2, result.remindersCreated());
        assertEquals(List.of(quiet, quietInterview), queryInts("SELECT application_id FROM reminders ORDER BY application_id"));
        assertEquals(List.of(2), queryInts("SELECT count(*)::int FROM reminders WHERE source = 'auto' AND due_on = '2027-01-10'"));
    }

    @Test
    void runningTwiceCreatesNoDuplicates() throws Exception {
        application("applied", 10);

        job().run(db, TODAY);
        ReminderJob.Result second = job().run(db, TODAY);

        assertEquals(0, second.remindersCreated());
        assertEquals(List.of(1), queryInts("SELECT count(*)::int FROM reminders"));
    }

    @Test
    void doesNotRecreateAReminderJustMarkedDone() throws Exception {
        application("applied", 10);
        job().run(db, TODAY);
        exec("UPDATE reminders SET done_at = now()");

        assertEquals(0, job().run(db, TODAY).remindersCreated());
    }

    @Test
    void aRecentNoteCountsAsActivity() throws Exception {
        int id = application("applied", 10);
        exec("INSERT INTO notes (application_id, body, created_at) VALUES (" + id + ", 'Called them', now() - interval '1 day')");

        assertEquals(0, job().run(db, TODAY).remindersCreated());
    }

    @Test
    void deletesExpiredSessionsOnly() throws Exception {
        exec("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (1, repeat('a', 64), now() - interval '1 day')");
        exec("INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (1, repeat('b', 64), now() + interval '1 day')");

        assertEquals(1, job().run(db, TODAY).sessionsDeleted());
        assertEquals(List.of(1), queryInts("SELECT count(*)::int FROM sessions"));
    }

    // Quiet days are measured from the database's own current_date, so the fixture sets updated_at relative to it.
    private int application(String status, int quietDays) throws SQLException {
        return queryInts("""
                INSERT INTO applications (company_id, role_title, status, updated_at)
                VALUES (1, 'Backend Developer', '%s', now() - interval '%d days') RETURNING id
                """.formatted(status, quietDays)).getFirst();
    }

    private ReminderJob job() {
        return new ReminderJob(FollowUpPolicy.defaults());
    }

    private void exec(String sql) throws SQLException {
        try (Statement st = db.createStatement()) {
            st.execute(sql);
        }
    }

    private List<Integer> queryInts(String sql) throws SQLException {
        try (Statement st = db.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            var values = new java.util.ArrayList<Integer>();
            while (rs.next()) values.add(rs.getInt(1));
            return values;
        }
    }

    private static List<String> migrations() throws IOException {
        Path dir = Path.of("..", "api", "drizzle");
        assertTrue(Files.isDirectory(dir), "API migrations not found at " + dir.toAbsolutePath());
        try (Stream<Path> folders = Files.list(dir)) {
            return folders.filter(Files::isDirectory).sorted()
                    .map(folder -> folder.resolve("migration.sql"))
                    .map(ReminderJobTest::read)
                    .toList();
        }
    }

    private static String read(Path file) {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }
}
