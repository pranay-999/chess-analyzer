package com.chessanalyzer.lichess;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.queryParam;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.hamcrest.Matchers.startsWith;

/** No internet: MockRestServiceServer answers inside the RestClient (see ChessComClientTest). */
class LichessExplorerClientTest {

    private static final String START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

    @Test
    void sendsTheTokenAndReadsTheMoves() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        LichessExplorerClient client = new LichessExplorerClient(builder, "lip_test");

        server.expect(requestTo(startsWith("https://explorer.lichess.ovh/lichess?")))
                .andExpect(queryParam("ratings", "1600%2C1800"))   // the URI template encodes the comma; Lichess decodes it
                .andExpect(queryParam("speeds", "blitz"))
                .andExpect(header("Authorization", "Bearer lip_test"))
                .andRespond(withSuccess("""
                        {"white": 60, "draws": 10, "black": 30,
                         "moves": [{"uci": "e2e4", "san": "e4", "averageRating": 1712, "white": 40, "draws": 5, "black": 20, "game": null},
                                   {"uci": "d2d4", "san": "d4", "averageRating": 1720, "white": 20, "draws": 5, "black": 10, "game": null}],
                         "topGames": [], "opening": null}
                        """, MediaType.APPLICATION_JSON));

        var r = client.lichessGames(START, "1600,1800", "blitz");
        assertEquals(100, r.white() + r.draws() + r.black());
        assertEquals("e4", r.moves().getFirst().san());
        assertEquals(1712, r.moves().getFirst().averageRating());
        server.verify();
    }

    @Test
    void withoutATokenItSaysHowToGetOne() {
        LichessExplorerClient client = new LichessExplorerClient(RestClient.builder(), "");
        var e = assertThrows(LichessExplorerClient.ExplorerUnavailableException.class, () -> client.masterGames(START));
        assertEquals(true, e.getMessage().contains("LICHESS_TOKEN"));
    }

    @Test
    void aRefusedTokenIsExplained() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        LichessExplorerClient client = new LichessExplorerClient(builder, "lip_wrong");
        server.expect(requestTo(startsWith("https://explorer.lichess.ovh/masters?"))).andRespond(withStatus(HttpStatus.UNAUTHORIZED));
        var e = assertThrows(LichessExplorerClient.ExplorerUnavailableException.class, () -> client.masterGames(START));
        assertEquals("Lichess refused the token. Check LICHESS_TOKEN.", e.getMessage());
    }
}
