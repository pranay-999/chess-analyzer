package com.chessanalyzer.lichess;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;

/**
 * Lichess's opening explorer (https://lichess.org/api#tag/Opening-Explorer): for any position,
 * how often each move was played and how those games ended, from millions of Lichess games
 * (filtered by rating band and speed) or from master games.
 *
 * Since 2025 it only answers requests with a personal Lichess token. Create one for free at
 * lichess.org/account/oauth/token (no scopes needed) and give it to the app as the environment
 * variable LICHESS_TOKEN. The token stays on the server: the browser never sees it.
 */
@Component
public class LichessExplorerClient {

    private final RestClient restClient;
    private final String token;

    public LichessExplorerClient(RestClient.Builder builder, @Value("${lichess.explorer-token:}") String token) {
        this.restClient = builder
                .baseUrl("https://explorer.lichess.ovh")
                .defaultHeader(HttpHeaders.USER_AGENT, "chess-analyzer (personal learning project)")
                .build();
        this.token = token == null ? "" : token.trim();
    }

    /** The JSON Lichess sends back (only the fields we use; Spring Boot ignores the rest). */
    public record ExplorerResponse(long white, long draws, long black, List<ExplorerMove> moves, Opening opening) {
    }

    public record ExplorerMove(String uci, String san, Integer averageRating, long white, long draws, long black) {
    }

    public record Opening(String eco, String name) {
    }

    public boolean isConfigured() {
        return !token.isEmpty();
    }

    /** @param ratings comma-separated band starts, e.g. "1600,1800"; @param speeds e.g. "blitz,rapid" */
    public ExplorerResponse lichessGames(String fen, String ratings, String speeds) {
        return call("/lichess?fen={fen}&ratings={ratings}&speeds={speeds}&moves=15&topGames=0&recentGames=0",
                fen, ratings, speeds);
    }

    public ExplorerResponse masterGames(String fen) {
        return call("/masters?fen={fen}&moves=15&topGames=0", fen);
    }

    private ExplorerResponse call(String uri, Object... variables) {
        if (!isConfigured()) {
            throw new ExplorerUnavailableException("The Lichess database needs a Lichess token. Create one at "
                    + "lichess.org/account/oauth/token and start the app with LICHESS_TOKEN set.");
        }
        try {
            return restClient.get().uri(uri, variables)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                    .retrieve()
                    .body(ExplorerResponse.class);
        } catch (HttpClientErrorException.Unauthorized e) {
            throw new ExplorerUnavailableException("Lichess refused the token. Check LICHESS_TOKEN.");
        } catch (HttpClientErrorException.TooManyRequests e) {
            throw new ExplorerUnavailableException("Lichess is asking us to slow down. Try again in a minute.");
        } catch (RestClientException e) {
            throw new ExplorerUnavailableException("The Lichess opening explorer didn't answer. Try again later.");
        }
    }

    /** Becomes HTTP 503 (see ApiExceptionHandler): the page shows the message. */
    public static class ExplorerUnavailableException extends RuntimeException {
        public ExplorerUnavailableException(String message) {
            super(message);
        }
    }
}
