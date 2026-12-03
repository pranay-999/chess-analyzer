package com.chessanalyzer.opening;

import com.chessanalyzer.chess.Color;
import com.chessanalyzer.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Duration;
import java.time.Instant;

/**
 * One opening line in your repertoire (a row in "repertoire_lines"), with its practice schedule.
 * Same spaced-repetition idea as Puzzle: play the whole line without a mistake and it comes back
 * in 1, 2, 4, 8 … days; make a mistake and it comes back in a few minutes.
 */
@Entity
@Table(name = "repertoire_lines")
public class RepertoireLine {

    static final int MAX_INTERVAL_DAYS = 60;
    static final Duration RETRY_AFTER_MISTAKE = Duration.ofMinutes(5);

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    private String name;
    private String eco;

    @Column(nullable = false, columnDefinition = "text")
    private String moves;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Color color;

    @Column(nullable = false)
    private int intervalDays;

    @Column(nullable = false)
    private Instant dueAt;

    @Column(nullable = false)
    private int attempts;

    @Column(nullable = false)
    private int successes;

    @Column(nullable = false)
    private Instant createdAt;

    protected RepertoireLine() {
    }

    public RepertoireLine(User user, String name, String eco, String moves, Color color, Instant now) {
        this.user = user;
        this.name = name;
        this.eco = eco;
        this.moves = moves;
        this.color = color;
        this.dueAt = now;          // new lines are due straight away
        this.createdAt = now;
    }

    /** After practising the whole line: {@code perfect} = no wrong moves. */
    public void recordPractice(boolean perfect, Instant now) {
        attempts++;
        if (perfect) {
            successes++;
            intervalDays = intervalDays == 0 ? 1 : Math.min(intervalDays * 2, MAX_INTERVAL_DAYS);
            dueAt = now.plus(Duration.ofDays(intervalDays));
        } else {
            intervalDays = 0;
            dueAt = now.plus(RETRY_AFTER_MISTAKE);
        }
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getEco() { return eco; }
    public String getMoves() { return moves; }
    public Color getColor() { return color; }
    public int getIntervalDays() { return intervalDays; }
    public Instant getDueAt() { return dueAt; }
    public int getAttempts() { return attempts; }
    public int getSuccesses() { return successes; }
}
