package com.chessanalyzer.library;

import com.chessanalyzer.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

/** An analysis board you saved: where it starts and the moves you played (a row in "saved_analyses"). */
@Entity
@Table(name = "saved_analyses")
public class SavedAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String startFen;

    @Column(nullable = false, columnDefinition = "text")
    private String moves;

    @Column(nullable = false)
    private Instant createdAt;

    protected SavedAnalysis() {
    }

    public SavedAnalysis(User user, String name, String startFen, String moves, Instant now) {
        this.user = user;
        this.name = name;
        this.startFen = startFen;
        this.moves = moves;
        this.createdAt = now;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getStartFen() { return startFen; }
    public String getMoves() { return moves; }
    public Instant getCreatedAt() { return createdAt; }
}
