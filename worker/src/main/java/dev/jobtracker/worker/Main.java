package dev.jobtracker.worker;

import java.sql.Connection;
import java.sql.DriverManager;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Runs the reminder job on a schedule (every WORKER_INTERVAL_MINUTES, default 60), or once with
 * WORKER_RUN_ONCE=true, which suits a cron job or a one-off check.
 *
 * Environment: DATABASE_URL (required), WORKER_INTERVAL_MINUTES, WORKER_RUN_ONCE, WORKER_TIMEZONE
 * (whose "today" is used for due dates, default Asia/Jerusalem).
 */
public final class Main {

    private static final Logger log = Logger.getLogger("reminders-worker");

    public static void main(String[] args) throws Exception {
        System.setProperty("java.util.logging.SimpleFormatter.format", "%1$tF %1$tT %4$s %5$s%6$s%n");

        DatabaseUrl database = DatabaseUrl.parse(System.getenv("DATABASE_URL"));
        long intervalMinutes = Long.parseLong(env("WORKER_INTERVAL_MINUTES", "60"));
        boolean runOnce = Boolean.parseBoolean(env("WORKER_RUN_ONCE", "false"));
        ZoneId zone = ZoneId.of(env("WORKER_TIMEZONE", "Asia/Jerusalem"));
        ReminderJob job = new ReminderJob(FollowUpPolicy.defaults());

        Runnable run = () -> {
            try (Connection connection = DriverManager.getConnection(database.jdbcUrl(), database.properties())) {
                ReminderJob.Result result = job.run(connection, LocalDate.now(zone));
                log.info("Run finished: %d reminders created, %d expired sessions deleted"
                        .formatted(result.remindersCreated(), result.sessionsDeleted()));
            } catch (Exception e) {
                // Log and keep the schedule going: one failed run (e.g. the database restarting) shouldn't stop the worker.
                log.log(Level.SEVERE, "Run failed", e);
            }
        };

        if (runOnce) {
            run.run();
            return;
        }

        ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor();
        CountDownLatch stopped = new CountDownLatch(1);
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            log.info("Shutting down");
            scheduler.shutdown();
            stopped.countDown();
        }));

        log.info("Starting, running every %d minutes".formatted(intervalMinutes));
        scheduler.scheduleWithFixedDelay(run, 0, intervalMinutes, TimeUnit.MINUTES);
        stopped.await();
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }
}
