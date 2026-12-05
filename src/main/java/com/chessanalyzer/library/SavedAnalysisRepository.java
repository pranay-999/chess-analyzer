package com.chessanalyzer.library;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SavedAnalysisRepository extends JpaRepository<SavedAnalysis, Long> {

    List<SavedAnalysis> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<SavedAnalysis> findByIdAndUserId(Long id, Long userId);
}
