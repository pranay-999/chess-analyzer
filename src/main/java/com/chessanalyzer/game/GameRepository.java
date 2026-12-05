package com.chessanalyzer.game;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface GameRepository extends JpaRepository<Game, Long> {

    /** SELECT EXISTS(... WHERE chesscom_url = ?) — used to skip games we already imported. */
    boolean existsByChesscomUrl(String chesscomUrl);

    /**
     * Spring Data reads the method name: games whose player.username = ?, newest first.
     * Pageable adds LIMIT/OFFSET; Page also runs a COUNT query so we know the total.
     */
    Page<Game> findByPlayerUsernameOrderByPlayedAtDesc(String username, Pageable pageable);

    /**
     * Bot games of an account, plus the ownerless ones this browser remembers (played while logged out).
     * JPQL, written against the entity: ":ids" is a list, so "IN :ids" works with any number of ids.
     * Callers pass -1 for "no account" and [-1] for "no ids" (no row has id -1), which keeps the SQL simple.
     */
    @Query("""
            SELECT g FROM Game g
            WHERE g.source = com.chessanalyzer.game.GameSource.BOT
              AND (g.ownerId = :ownerId OR (g.ownerId IS NULL AND g.id IN :ids))
            ORDER BY g.playedAt DESC
            """)
    List<Game> findBotGames(@Param("ownerId") Long ownerId, @Param("ids") List<Long> ids, Pageable pageable);

    /**
     * Loads a game AND its moves in ONE query (a JOIN). Without @EntityGraph, the
     * LAZY moves list would need a second query the first time we touch it.
     * ("WithMoves" in the name is just a label; Spring ignores words between find and By.)
     */
    @EntityGraph(attributePaths = "moves")
    Optional<Game> findWithMovesById(Long id);
}
