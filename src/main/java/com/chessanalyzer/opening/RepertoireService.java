package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Color;
import com.chessanalyzer.user.User;
import com.chessanalyzer.user.UserPrincipal;
import com.chessanalyzer.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/**
 * Your saved opening lines and their practice schedule. Every method takes the logged-in
 * user (UserPrincipal) and only ever reads or changes THAT user's lines.
 */
@Service
@Transactional
public class RepertoireService {

    /** Longer than any real opening line; stops someone storing a whole game as "a line". */
    static final int MAX_PLIES = 40;

    private final RepertoireRepository lines;
    private final UserRepository users;
    private final OpeningService openings;

    public RepertoireService(RepertoireRepository lines, UserRepository users, OpeningService openings) {
        this.lines = lines;
        this.users = users;
        this.openings = openings;
    }

    public record RepertoireView(long id, String name, String eco, List<String> san, Color color,
                                 Instant dueAt, boolean due, int intervalDays, int attempts, int successes) {
        static RepertoireView of(RepertoireLine l, Instant now) {
            return new RepertoireView(l.getId(), l.getName(), l.getEco(), List.of(l.getMoves().split(" ")), l.getColor(),
                    l.getDueAt(), !l.getDueAt().isAfter(now), l.getIntervalDays(), l.getAttempts(), l.getSuccesses());
        }
    }

    @Transactional(readOnly = true)
    public List<RepertoireView> list(UserPrincipal me) {
        Instant now = Instant.now();
        return lines.findByUserIdOrderByDueAtAsc(me.id()).stream().map(l -> RepertoireView.of(l, now)).toList();
    }

    /**
     * Saves a line. The moves are replayed first, so only legal sequences get in, and the
     * name/ECO come from the opening list rather than from the browser.
     */
    public RepertoireView add(UserPrincipal me, List<String> san, Color color) {
        if (san == null || san.isEmpty()) throw new IllegalArgumentException("Pick at least one move");
        if (san.size() > MAX_PLIES) throw new IllegalArgumentException("A repertoire line can have at most " + MAX_PLIES + " moves");
        if (color == null) throw new IllegalArgumentException("Choose the side you play");
        OpeningService.LineDetail line = openings.replay(san);           // illegal move -> 400
        String moves = String.join(" ", line.moves().stream().map(OpeningService.MoveView::san).toList());
        if (lines.existsByUserIdAndMovesAndColor(me.id(), moves, color)) {
            throw new IllegalArgumentException("This line is already in your repertoire");
        }
        User user = users.findById(me.id()).orElseThrow(() -> new IllegalArgumentException("Your account no longer exists"));
        Instant now = Instant.now();
        RepertoireLine saved = lines.save(new RepertoireLine(user, line.name(), line.eco(), moves, color, now));
        return RepertoireView.of(saved, now);
    }

    public void remove(UserPrincipal me, long id) {
        lines.delete(load(me, id));
    }

    /** Called when you finish practising a line; dirty checking saves the new schedule. */
    public RepertoireView practised(UserPrincipal me, long id, boolean perfect) {
        RepertoireLine line = load(me, id);
        Instant now = Instant.now();
        line.recordPractice(perfect, now);
        return RepertoireView.of(line, now);
    }

    private RepertoireLine load(UserPrincipal me, long id) {
        return lines.findByIdAndUserId(id, me.id())
                .orElseThrow(() -> new IllegalArgumentException("Repertoire line " + id + " not found"));
    }
}
