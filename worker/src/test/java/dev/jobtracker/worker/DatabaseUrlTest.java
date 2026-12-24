package dev.jobtracker.worker;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class DatabaseUrlTest {

    @Test
    void convertsAPostgresUrlToJdbc() {
        DatabaseUrl url = DatabaseUrl.parse("postgres://jobtracker:secret@db:5432/jobtracker");
        assertEquals("jdbc:postgresql://db:5432/jobtracker", url.jdbcUrl());
        assertEquals("jobtracker", url.properties().getProperty("user"));
        assertEquals("secret", url.properties().getProperty("password"));
    }

    @Test
    void decodesSpecialCharactersAndKeepsQueryOptions() {
        DatabaseUrl url = DatabaseUrl.parse("postgresql://me:p%40ss@localhost/app?sslmode=require");
        assertEquals("jdbc:postgresql://localhost:5432/app?sslmode=require", url.jdbcUrl());
        assertEquals("p@ss", url.properties().getProperty("password"));
    }

    @Test
    void rejectsMissingOrOtherUrls() {
        assertThrows(IllegalArgumentException.class, () -> DatabaseUrl.parse(null));
        assertThrows(IllegalArgumentException.class, () -> DatabaseUrl.parse("mysql://x@y/z"));
    }
}
