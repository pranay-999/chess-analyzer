package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Color;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RepertoireRepository extends JpaRepository<RepertoireLine, Long> {

    /** Your lines, the ones due soonest first. */
    List<RepertoireLine> findByUserIdOrderByDueAtAsc(Long userId);

    /** Only ever touch a line through its owner: someone else's id simply isn't found. */
    Optional<RepertoireLine> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndMovesAndColor(Long userId, String moves, Color color);
}
