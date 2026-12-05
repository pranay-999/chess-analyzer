package com.chessanalyzer.library;

import com.chessanalyzer.game.Game;
import com.chessanalyzer.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * A named list of games ("Sicilian wins", "Endgames to study"), a row in "collections".
 *
 * @ManyToMany: a collection holds many games and a game can be in many collections. JPA manages the
 * link table (collection_games) for us: adding a Game to the set inserts a row there, removing deletes it.
 * (Named GameCollection so it isn't confused with java.util.Collection.)
 */
@Entity
@Table(name = "collections")
public class GameCollection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private Instant createdAt;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "collection_games",
            joinColumns = @JoinColumn(name = "collection_id"),
            inverseJoinColumns = @JoinColumn(name = "game_id"))
    private Set<Game> games = new LinkedHashSet<>();   // a Set: the same game can't be in it twice

    protected GameCollection() {
    }

    public GameCollection(User user, String name, Instant now) {
        this.user = user;
        this.name = name;
        this.createdAt = now;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public Instant getCreatedAt() { return createdAt; }
    public Set<Game> getGames() { return games; }
}
