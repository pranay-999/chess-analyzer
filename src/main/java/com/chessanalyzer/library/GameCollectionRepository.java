package com.chessanalyzer.library;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GameCollectionRepository extends JpaRepository<GameCollection, Long> {

    List<GameCollection> findByUserIdOrderByNameAsc(Long userId);

    Optional<GameCollection> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndNameIgnoreCase(Long userId, String name);
}
