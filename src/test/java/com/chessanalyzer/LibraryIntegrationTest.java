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

/** Saved analyses, collections and game search, end to end (real app, Postgres, login + CSRF). */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "auto-analysis.enabled=false")   // no background Stockfish runs in these tests
class LibraryIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @LocalServerPort
    int port;

    private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST = new ParameterizedTypeReference<>() {
    };
    private static final String START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

    @Test
    void savingNeedsARealAccount() {
        TestBrowser anonymous = new TestBrowser(port);
        HttpClientErrorException noLogin = assertThrows(HttpClientErrorException.class,
                () -> anonymous.http.get().uri("/api/saved-analyses").retrieve().body(String.class));
        assertEquals(HttpStatus.UNAUTHORIZED, noLogin.getStatusCode());

        TestBrowser guest = new TestBrowser(port);
        guest.http.post().uri("/api/auth/guest").retrieve().toBodilessEntity();
        HttpClientErrorException asGuest = assertThrows(HttpClientErrorException.class, () -> guest.http.post()
                .uri("/api/saved-analyses").body(Map.of("name", "x", "startFen", START, "moves", List.of("e2e4")))
                .retrieve().body(Map.class));
        assertEquals(HttpStatus.FORBIDDEN, asGuest.getStatusCode());
        assertTrue(asGuest.getResponseBodyAsString().contains("Create a free account"));
    }

    @Test
    void saveAndReopenAnalyses() {
        TestBrowser erin = signedUp("erin");
        Map<?, ?> saved = erin.http.post().uri("/api/saved-analyses")
                .body(Map.of("name", "My French idea", "startFen", START, "moves", List.of("e2e4", "e7e6", "d2d4", "d7d5")))
                .retrieve().body(Map.class);
        assertEquals("My French idea", saved.get("name"));

        HttpClientErrorException illegal = assertThrows(HttpClientErrorException.class, () -> erin.http.post()
                .uri("/api/saved-analyses").body(Map.of("startFen", START, "moves", List.of("e2e5")))
                .retrieve().body(Map.class));
        assertEquals(HttpStatus.BAD_REQUEST, illegal.getStatusCode());

        List<Map<String, Object>> mine = erin.http.get().uri("/api/saved-analyses").retrieve().body(LIST);
        assertEquals(1, mine.size());
        assertEquals(List.of("e2e4", "e7e6", "d2d4", "d7d5"), mine.getFirst().get("moves"));

        TestBrowser frank = signedUp("frank");   // someone else sees nothing and can't delete it
        assertTrue(frank.http.get().uri("/api/saved-analyses").retrieve().body(LIST).isEmpty());
        long id = ((Number) saved.get("id")).longValue();
        assertThrows(HttpClientErrorException.class, () -> frank.http.delete().uri("/api/saved-analyses/" + id).retrieve().toBodilessEntity());
        erin.http.delete().uri("/api/saved-analyses/" + id).retrieve().toBodilessEntity();
        assertTrue(erin.http.get().uri("/api/saved-analyses").retrieve().body(LIST).isEmpty());
    }

    @Test
    void collectionsAndSearch() {
        TestBrowser gina = signedUp("gina");
        long gameId = importGame(gina, "gina", "hugo", "1-0", "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 1-0");
        importGame(gina, "ivan", "gina", "1/2-1/2", "1. d4 d5 2. c4 e6 1/2-1/2");

        Map<?, ?> created = gina.http.post().uri("/api/collections").body(Map.of("name", "Sicilian wins")).retrieve().body(Map.class);
        long id = ((Number) created.get("id")).longValue();
        HttpClientErrorException duplicate = assertThrows(HttpClientErrorException.class,
                () -> gina.http.post().uri("/api/collections").body(Map.of("name", "sicilian WINS")).retrieve().body(Map.class));
        assertEquals(HttpStatus.BAD_REQUEST, duplicate.getStatusCode());

        Map<?, ?> added = gina.http.post().uri("/api/collections/{id}/games/{g}", id, gameId).retrieve().body(Map.class);
        assertEquals(1, added.get("games"));
        gina.http.post().uri("/api/collections/{id}/games/{g}", id, gameId).retrieve().body(Map.class);   // twice: still one
        assertEquals(1, gina.http.get().uri("/api/collections/{id}/games", id).retrieve().body(LIST).size());

        // Search: by player and side, by opening words, by result.
        assertEquals(1L, total(gina, "/api/games/search?player=Gina&color=WHITE"));
        assertEquals(2L, total(gina, "/api/games/search?player=gina"));
        assertEquals(1L, total(gina, "/api/games/search?player=gina&result=1/2-1/2"));
        assertEquals(0L, total(gina, "/api/games/search?player=nobody"));

        gina.http.delete().uri("/api/collections/{id}/games/{g}", id, gameId).retrieve().body(Map.class);
        assertTrue(gina.http.get().uri("/api/collections/{id}/games", id).retrieve().body(LIST).isEmpty());
    }

    private long importGame(TestBrowser browser, String white, String black, String result, String moves) {
        String pgn = "[White \"" + white + "\"]\n[Black \"" + black + "\"]\n[Result \"" + result + "\"]\n\n" + moves + "\n";
        Map<?, ?> game = browser.http.post().uri("/api/games/import").body(Map.of("text", pgn, "playerColor", "WHITE"))
                .retrieve().body(Map.class);
        return ((Number) game.get("id")).longValue();
    }

    private long total(TestBrowser browser, String uri) {
        return ((Number) browser.http.get().uri(uri).retrieve().body(Map.class).get("totalElements")).longValue();
    }

    private TestBrowser signedUp(String name) {
        TestBrowser browser = new TestBrowser(port);
        browser.http.post().uri("/api/auth/signup").body(Map.of("username", name, "password", "secret-pass"))
                .retrieve().toBodilessEntity();
        return browser;
    }
}
