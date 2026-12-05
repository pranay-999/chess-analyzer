package com.chessanalyzer.web;

import com.chessanalyzer.game.GameSummary;
import com.chessanalyzer.library.LibraryService;
import com.chessanalyzer.library.LibraryService.CollectionView;
import com.chessanalyzer.library.LibraryService.SavedAnalysisView;
import com.chessanalyzer.user.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Saved analyses and game collections. Login required (SecurityConfig), and a real account (LibraryService). */
@RestController
public class LibraryController {

    private final LibraryService library;

    public LibraryController(LibraryService library) {
        this.library = library;
    }

    public record SaveAnalysisRequest(String name, String startFen, List<String> moves) {
    }

    public record NameRequest(String name) {
    }

    @GetMapping("/api/saved-analyses")
    public List<SavedAnalysisView> savedAnalyses(@AuthenticationPrincipal UserPrincipal me) {
        return library.savedAnalyses(me);
    }

    /** POST /api/saved-analyses {"name": "My Najdorf idea", "startFen": "…", "moves": ["e2e4", "c7c5"]} */
    @PostMapping("/api/saved-analyses")
    @ResponseStatus(HttpStatus.CREATED)
    public SavedAnalysisView saveAnalysis(@AuthenticationPrincipal UserPrincipal me, @RequestBody SaveAnalysisRequest body) {
        return library.saveAnalysis(me, body.name(), body.startFen(), body.moves() == null ? List.of() : body.moves());
    }

    @DeleteMapping("/api/saved-analyses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteAnalysis(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id) {
        library.deleteAnalysis(me, id);
    }

    @GetMapping("/api/collections")
    public List<CollectionView> collections(@AuthenticationPrincipal UserPrincipal me) {
        return library.collections(me);
    }

    @PostMapping("/api/collections")
    @ResponseStatus(HttpStatus.CREATED)
    public CollectionView createCollection(@AuthenticationPrincipal UserPrincipal me, @RequestBody NameRequest body) {
        return library.createCollection(me, body.name());
    }

    @DeleteMapping("/api/collections/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCollection(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id) {
        library.deleteCollection(me, id);
    }

    @GetMapping("/api/collections/{id}/games")
    public List<GameSummary> collectionGames(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id) {
        return library.collectionGames(me, id);
    }

    @PostMapping("/api/collections/{id}/games/{gameId}")
    public CollectionView addGame(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id, @PathVariable long gameId) {
        return library.addGame(me, id, gameId);
    }

    @DeleteMapping("/api/collections/{id}/games/{gameId}")
    public CollectionView removeGame(@AuthenticationPrincipal UserPrincipal me, @PathVariable long id, @PathVariable long gameId) {
        return library.removeGame(me, id, gameId);
    }
}
