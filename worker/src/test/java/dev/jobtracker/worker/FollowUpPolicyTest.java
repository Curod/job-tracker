package dev.jobtracker.worker;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class FollowUpPolicyTest {

    private final FollowUpPolicy policy = FollowUpPolicy.defaults();

    @Test
    void remindsOnceTheQuietPeriodForTheStatusHasPassed() {
        assertTrue(policy.reminderFor("applied", 6, "Dev", "Wix").isEmpty());
        assertTrue(policy.reminderFor("applied", 7, "Dev", "Wix").isPresent());
        assertTrue(policy.reminderFor("interview", 3, "Dev", "Wix").isPresent());
    }

    @Test
    void laterStagesGetRemindersSooner() {
        assertTrue(policy.thresholdFor("interview").orElseThrow() < policy.thresholdFor("screening").orElseThrow());
        assertTrue(policy.thresholdFor("screening").orElseThrow() < policy.thresholdFor("applied").orElseThrow());
    }

    @Test
    void neverRemindsAboutFinalStatuses() {
        assertTrue(policy.reminderFor("offer", 100, "Dev", "Wix").isEmpty());
        assertTrue(policy.reminderFor("rejected", 100, "Dev", "Wix").isEmpty());
    }

    @Test
    void writesAMessageNamingTheRoleCompanyAndSilence() {
        assertEquals(
                "Check in after your interview for Backend Developer at Monday.com (no update for 4 days)",
                policy.reminderFor("interview", 4, "Backend Developer", "Monday.com").orElseThrow());
    }
}
