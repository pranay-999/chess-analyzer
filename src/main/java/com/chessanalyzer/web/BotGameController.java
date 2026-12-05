package com.chessanalyzer.web;

import com.chessanalyzer.chess.Color;
import com.chessanalyzer.game.GameService;
import com.chessanalyzer.game.GameSummary;
import com.chessanalyzer.game.PastedGameService;
import com.chessanalyzer.user.UserPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

/**
 * Bot games are stored the moment they end (the Play page sends them), for everyone:
 *  - logged in (an account or a guest): the game belongs to that account and follows you to other devices;
 *  - logged out: it's stored without an owner, and the browser remembers its id.
 * @AuthenticationPrincipal gives null when nobody is logged in, which is fine here.
 */
@RestController
@RequestMapping("/api/bot-games")
public class BotGameController {

    private final PastedGameService pastedGames;
    private final GameService gameService;

    public BotGameController(PastedGameService pastedGames, GameService gameService) {
        this.pastedGames = pastedGames;
        this.gameService = gameService;
    }

    public record BotGameRequest(String pgn, Color you) {
    }

    /** POST /api/bot-games   body: {"pgn": "...", "you": "WHITE"} → 201 with the stored game. */
    @PostMapping
    public ResponseEntity<GameSummary> save(@AuthenticationPrincipal UserPrincipal me, @RequestBody BotGameRequest body) {
        GameSummary game = pastedGames.importBotGame(body.pgn(), body.you(), me == null ? null : me.id());
        return ResponseEntity.created(URI.create("/api/games/" + game.id())).body(game);
    }

    /** GET /api/bot-games?ids=12,15 → your bot games, newest first (ids = the ones this browser played logged out). */
    @GetMapping
    public List<GameSummary> list(@AuthenticationPrincipal UserPrincipal me,
                                  @RequestParam(required = false) List<Long> ids) {
        return gameService.botGames(me == null ? null : me.id(), ids);
    }
}
