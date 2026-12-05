package com.chessanalyzer.library;

import com.chessanalyzer.chess.Board;
import com.chessanalyzer.chess.Move;
import com.chessanalyzer.game.Game;
import com.chessanalyzer.game.GameNotFoundException;
import com.chessanalyzer.game.GameRepository;
import com.chessanalyzer.game.GameSummary;
import com.chessanalyzer.user.User;
import com.chessanalyzer.user.UserPrincipal;
import com.chessanalyzer.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;

/**
 * Your library: analyses saved from the analysis board, and collections of games.
 * Everything here needs a real account (see {@link #account}) and only ever touches the logged-in
 * user's own rows: every lookup goes "by id AND user id", so someone else's id simply isn't found.
 */
@Service
@Transactional
public class LibraryService {

    static final int MAX_MOVES = 400;

    private final SavedAnalysisRepository analyses;
    private final GameCollectionRepository collections;
    private final GameRepository games;
    private final UserRepository users;

    public LibraryService(SavedAnalysisRepository analyses, GameCollectionRepository collections,
                          GameRepository games, UserRepository users) {
        this.analyses = analyses;
        this.collections = collections;
        this.games = games;
        this.users = users;
    }

    // ------------------------------------------------------------------ saved analyses

    public record SavedAnalysisView(long id, String name, String startFen, List<String> moves, Instant createdAt) {
        static SavedAnalysisView of(SavedAnalysis a) {
            List<String> moves = a.getMoves().isEmpty() ? List.of() : List.of(a.getMoves().split(" "));
            return new SavedAnalysisView(a.getId(), a.getName(), a.getStartFen(), moves, a.getCreatedAt());
        }
    }

    @Transactional(readOnly = true)
    public List<SavedAnalysisView> savedAnalyses(UserPrincipal me) {
        account(me);
        return analyses.findByUserIdOrderByCreatedAtDesc(me.id()).stream().map(SavedAnalysisView::of).toList();
    }

    /** The moves are replayed first: only a legal line from a valid position gets saved. */
    public SavedAnalysisView saveAnalysis(UserPrincipal me, String name, String startFen, List<String> uciMoves) {
        User user = account(me);
        if (uciMoves.size() > MAX_MOVES) throw new IllegalArgumentException("At most " + MAX_MOVES + " moves can be saved");
        Board board = Board.fromFen(startFen);   // bad FEN -> 400
        String fen = board.toFen();
        for (String uci : uciMoves) {
            Move move = Move.fromUci(uci);
            if (!board.legalMoves().contains(move)) throw new IllegalArgumentException("Illegal move " + uci);
            board = board.makeMove(move);
        }
        String title = name == null || name.isBlank() ? "Analysis " + LocalDate.now(ZoneOffset.UTC) : name.trim();
        if (title.length() > 100) title = title.substring(0, 100);
        SavedAnalysis saved = analyses.save(new SavedAnalysis(user, title, fen, String.join(" ", uciMoves), Instant.now()));
        return SavedAnalysisView.of(saved);
    }

    public void deleteAnalysis(UserPrincipal me, long id) {
        account(me);
        analyses.delete(analyses.findByIdAndUserId(id, me.id())
                .orElseThrow(() -> new IllegalArgumentException("Saved analysis " + id + " not found")));
    }

    // ------------------------------------------------------------------ collections

    public record CollectionView(long id, String name, int games, Instant createdAt) {
        static CollectionView of(GameCollection c) {
            return new CollectionView(c.getId(), c.getName(), c.getGames().size(), c.getCreatedAt());
        }
    }

    @Transactional(readOnly = true)
    public List<CollectionView> collections(UserPrincipal me) {
        account(me);
        return collections.findByUserIdOrderByNameAsc(me.id()).stream().map(CollectionView::of).toList();
    }

    public CollectionView createCollection(UserPrincipal me, String name) {
        User user = account(me);
        String title = name == null ? "" : name.trim();
        if (title.isEmpty() || title.length() > 80) throw new IllegalArgumentException("A collection needs a name of 1 to 80 characters");
        if (collections.existsByUserIdAndNameIgnoreCase(me.id(), title)) {
            throw new IllegalArgumentException("You already have a collection called \"" + title + "\"");
        }
        return CollectionView.of(collections.save(new GameCollection(user, title, Instant.now())));
    }

    public void deleteCollection(UserPrincipal me, long id) {
        collections.delete(collection(me, id));   // the link rows go with it (ON DELETE CASCADE); the games stay
    }

    /** The games in a collection, newest first. */
    @Transactional(readOnly = true)
    public List<GameSummary> collectionGames(UserPrincipal me, long id) {
        return collection(me, id).getGames().stream()
                .sorted(Comparator.comparing(Game::getPlayedAt).reversed())
                .map(GameSummary::from)
                .toList();
    }

    public CollectionView addGame(UserPrincipal me, long id, long gameId) {
        GameCollection c = collection(me, id);
        c.getGames().add(games.findById(gameId).orElseThrow(() -> new GameNotFoundException(gameId)));   // a Set: adding twice is harmless
        return CollectionView.of(c);
    }

    public CollectionView removeGame(UserPrincipal me, long id, long gameId) {
        GameCollection c = collection(me, id);
        c.getGames().removeIf(g -> g.getId() == gameId);
        return CollectionView.of(c);
    }

    // ------------------------------------------------------------------ helpers

    private GameCollection collection(UserPrincipal me, long id) {
        account(me);
        return collections.findByIdAndUserId(id, me.id())
                .orElseThrow(() -> new IllegalArgumentException("Collection " + id + " not found"));
    }

    /** The logged-in user, who must have a real (non-guest) account. */
    private User account(UserPrincipal me) {
        if (me == null || me.guest()) throw new AccountRequiredException();
        return users.findById(me.id()).orElseThrow(() -> new IllegalArgumentException("Your account no longer exists"));
    }
}
