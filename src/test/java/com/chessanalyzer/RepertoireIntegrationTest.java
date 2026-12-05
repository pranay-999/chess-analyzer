package com.chessanalyzer;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.web.client.HttpClientErrorException;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The opening repertoire end to end: real app, real Postgres (Flyway V7), real login + CSRF. */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "auto-analysis.enabled=false")   // no background Stockfish runs in these tests
class RepertoireIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @LocalServerPort
    int port;

    private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST = new ParameterizedTypeReference<>() {
    };

    @Test
    void addPractiseAndRemoveLines() {
        TestBrowser anonymous = new TestBrowser(port);
        HttpClientErrorException noLogin = assertThrows(HttpClientErrorException.class,
                () -> anonymous.http.get().uri("/api/repertoire").retrieve().body(String.class));
        assertEquals(HttpStatus.UNAUTHORIZED, noLogin.getStatusCode());

        // Exploring needs no account.
        List<Map<String, Object>> found = anonymous.http.get().uri("/api/openings?q=najdorf&limit=3").retrieve().body(LIST);
        assertEquals(3, found.size());

        TestBrowser dana = signedUp("dana");
        Map<?, ?> added = dana.http.post().uri("/api/repertoire")
                .body(Map.of("moves", "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6", "color", "BLACK"))
                .retrieve().body(Map.class);
        assertEquals("Sicilian Defense: Najdorf Variation", added.get("name"));
        assertEquals(true, added.get("due"));
        long id = ((Number) added.get("id")).longValue();

        HttpClientErrorException twice = assertThrows(HttpClientErrorException.class, () -> dana.http.post().uri("/api/repertoire")
                .body(Map.of("moves", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6", "color", "BLACK")).retrieve().body(Map.class));
        assertEquals(HttpStatus.BAD_REQUEST, twice.getStatusCode());

        HttpClientErrorException illegal = assertThrows(HttpClientErrorException.class, () -> dana.http.post().uri("/api/repertoire")
                .body(Map.of("moves", "e4 e4", "color", "WHITE")).retrieve().body(Map.class));
        assertEquals(HttpStatus.BAD_REQUEST, illegal.getStatusCode());

        Map<?, ?> practised = dana.http.post().uri("/api/repertoire/" + id + "/practised")
                .body(Map.of("perfect", true)).retrieve().body(Map.class);
        assertEquals(1, practised.get("intervalDays"));
        assertEquals(false, practised.get("due"));

        // Someone else can neither see nor delete Dana's line.
        TestBrowser eve = signedUp("eve");
        assertTrue(eve.http.get().uri("/api/repertoire").retrieve().body(LIST).isEmpty());
        HttpClientErrorException notYours = assertThrows(HttpClientErrorException.class,
                () -> eve.http.delete().uri("/api/repertoire/" + id).retrieve().toBodilessEntity());
        assertEquals(HttpStatus.BAD_REQUEST, notYours.getStatusCode());

        dana.http.delete().uri("/api/repertoire/" + id).retrieve().toBodilessEntity();
        assertTrue(dana.http.get().uri("/api/repertoire").retrieve().body(LIST).isEmpty());
    }

    private TestBrowser signedUp(String name) {
        TestBrowser browser = new TestBrowser(port);
        browser.http.post().uri("/api/auth/signup").body(Map.of("username", name, "password", "secret-pass"))
                .retrieve().toBodilessEntity();
        return browser;
    }
}
