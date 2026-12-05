package com.chessanalyzer;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.client.HttpClientErrorException;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Accounts end to end: real app, real Postgres, real Spring Security (sessions + CSRF). */
@Testcontainers
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "auto-analysis.enabled=false")   // no background Stockfish runs in these tests
class AccountIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @LocalServerPort
    int port;

    record Me(Map<String, Object> user) {
    }

    @Test
    void signupLoginLogoutAndGuest() {
        TestBrowser browser = new TestBrowser(port);
        assertNull(me(browser));

        // Your repertoire needs a login: 401, not a redirect to some HTML page.
        HttpClientErrorException anonymous = assertThrows(HttpClientErrorException.class,
                () -> browser.http.get().uri("/api/repertoire").retrieve().body(String.class));
        assertEquals(HttpStatus.UNAUTHORIZED, anonymous.getStatusCode());

        signup(browser, "carol", "secret-pass");
        assertEquals("carol", me(browser).get("username"));

        browser.http.post().uri("/api/auth/logout").retrieve().toBodilessEntity();
        assertNull(me(browser));

        HttpClientErrorException wrong = assertThrows(HttpClientErrorException.class,
                () -> login(browser, "carol", "nope-nope"));
        assertEquals(HttpStatus.UNAUTHORIZED, wrong.getStatusCode());

        login(browser, "Carol", "secret-pass");   // usernames are case-insensitive
        assertEquals("carol", me(browser).get("username"));

        HttpClientErrorException taken = assertThrows(HttpClientErrorException.class,
                () -> signup(new TestBrowser(port), "CAROL", "another-pass"));
        assertEquals(HttpStatus.CONFLICT, taken.getStatusCode());

        TestBrowser guest = new TestBrowser(port);
        guest.http.post().uri("/api/auth/guest").retrieve().toBodilessEntity();
        assertTrue(((String) me(guest).get("username")).startsWith("Guest-"));
    }

    @Test
    void postWithoutCsrfTokenIsRejected() {
        // A plain client that doesn't send X-XSRF-TOKEN, like a forged request from another site.
        HttpClientErrorException forbidden = assertThrows(HttpClientErrorException.class,
                () -> org.springframework.web.client.RestClient.create("http://localhost:" + port)
                        .post().uri("/api/auth/guest").retrieve().toBodilessEntity());
        assertEquals(HttpStatus.FORBIDDEN, forbidden.getStatusCode());
    }

    @Test
    void settingsAreSavedWithTheAccount() {
        TestBrowser anonymous = new TestBrowser(port);
        HttpClientErrorException noLogin = assertThrows(HttpClientErrorException.class,
                () -> anonymous.http.get().uri("/api/auth/settings").retrieve().body(String.class));
        assertEquals(HttpStatus.UNAUTHORIZED, noLogin.getStatusCode());

        TestBrowser dave = new TestBrowser(port);
        signup(dave, "dave", "secret-pass");
        assertEquals("{}", dave.http.get().uri("/api/auth/settings").retrieve().body(String.class));   // nothing saved yet

        String mine = "{\"theme\":\"ocean\",\"board\":\"ice\",\"boardSize\":880}";
        dave.http.put().uri("/api/auth/settings").contentType(MediaType.APPLICATION_JSON).body(mine)
                .retrieve().toBodilessEntity();

        // Another browser, same account: the settings come back.
        TestBrowser laptop = new TestBrowser(port);
        login(laptop, "dave", "secret-pass");
        assertEquals(mine, laptop.http.get().uri("/api/auth/settings").retrieve().body(String.class));

        HttpClientErrorException notJson = assertThrows(HttpClientErrorException.class, () -> dave.http.put()
                .uri("/api/auth/settings").contentType(MediaType.APPLICATION_JSON).body("[1,2]").retrieve().toBodilessEntity());
        assertEquals(HttpStatus.BAD_REQUEST, notJson.getStatusCode());
        HttpClientErrorException tooBig = assertThrows(HttpClientErrorException.class, () -> dave.http.put()
                .uri("/api/auth/settings").contentType(MediaType.APPLICATION_JSON).body("{\"x\":\"" + "a".repeat(3000) + "\"}")
                .retrieve().toBodilessEntity());
        assertEquals(HttpStatus.BAD_REQUEST, tooBig.getStatusCode());
    }

    // ------------------------------------------------------------------ helpers

    private Map<String, Object> me(TestBrowser browser) {
        return browser.http.get().uri("/api/auth/me").retrieve().body(Me.class).user();
    }

    private void signup(TestBrowser browser, String username, String password) {
        browser.http.post().uri("/api/auth/signup").body(Map.of("username", username, "password", password))
                .retrieve().toBodilessEntity();
    }

    private void login(TestBrowser browser, String username, String password) {
        browser.http.post().uri("/api/auth/login").body(Map.of("username", username, "password", password))
                .retrieve().toBodilessEntity();
    }
}
