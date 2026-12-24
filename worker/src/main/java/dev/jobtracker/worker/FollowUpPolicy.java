package dev.jobtracker.worker;

import java.util.Map;
import java.util.Optional;

/**
 * Decides when a quiet application deserves a follow-up reminder. Pure logic, no database,
 * so the rules are easy to read and to unit test.
 *
 * The later the stage, the sooner silence matters: after an interview, three quiet days is a
 * reason to write; right after applying, a week is normal.
 */
public final class FollowUpPolicy {

    private final Map<String, Integer> quietDaysByStatus;

    public FollowUpPolicy(int applied, int screening, int interview) {
        this.quietDaysByStatus = Map.of("applied", applied, "screening", screening, "interview", interview);
    }

    public static FollowUpPolicy defaults() {
        return new FollowUpPolicy(7, 5, 3);
    }

    /** How many quiet days trigger a reminder for this status, or empty for final statuses. */
    public Optional<Integer> thresholdFor(String status) {
        return Optional.ofNullable(quietDaysByStatus.get(status));
    }

    /** The reminder text, or empty if no reminder is due yet. */
    public Optional<String> reminderFor(String status, long quietDays, String roleTitle, String companyName) {
        return thresholdFor(status)
                .filter(threshold -> quietDays >= threshold)
                .map(threshold -> message(status, quietDays, roleTitle, companyName));
    }

    private static String message(String status, long quietDays, String roleTitle, String companyName) {
        String action = switch (status) {
            case "applied" -> "Follow up on your application";
            case "screening" -> "Ask about next steps";
            case "interview" -> "Check in after your interview";
            default -> throw new IllegalArgumentException("No follow-up for status " + status);
        };
        return "%s for %s at %s (no update for %d days)".formatted(action, roleTitle, companyName, quietDays);
    }
}
