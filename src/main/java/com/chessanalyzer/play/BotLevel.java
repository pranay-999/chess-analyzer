package com.chessanalyzer.play;

import java.util.List;

/**
 * The bots you can play. Weak bots use OUR engine with a tiny search depth; stronger
 * ones use Stockfish with its "Skill Level" turned down and a limited depth.
 *
 * @param stockfishSkill null = use our own engine
 * @param depth          search depth (half-moves)
 * @param approxElo      rough playing strength, just to help people choose
 */
public record BotLevel(int level, String name, String description, Integer stockfishSkill, int depth, int approxElo) {

    /**
     * 10 bots, from "just learned the rules" to "you will lose". The ratings are rough guesses.
     * Stockfish's Skill Level (0-20) makes it pick worse moves on purpose; the depth limits how far it looks.
     */
    public static final List<BotLevel> ALL = List.of(
            new BotLevel(1, "Pawnie", "My own engine, looking 1 move ahead. Grabs material, misses tactics.", null, 1, 400),
            new BotLevel(2, "Rookie", "My own engine, looking 2 moves ahead. Sees simple threats.", null, 2, 700),
            new BotLevel(3, "Scholar", "My own engine, looking 3 moves ahead. Punishes hanging pieces.", null, 3, 1000),
            new BotLevel(4, "Casual", "Stockfish on its lowest skill: makes human-like mistakes.", 0, 5, 1200),
            new BotLevel(5, "Club player", "Stockfish skill 3. Solid, but leaves chances.", 3, 6, 1400),
            new BotLevel(6, "Tactician", "Stockfish skill 6. Spots forks and pins.", 6, 8, 1600),
            new BotLevel(7, "Strong", "Stockfish skill 10. Few mistakes.", 10, 10, 1900),
            new BotLevel(8, "Expert", "Stockfish skill 14. Hard to beat.", 14, 12, 2200),
            new BotLevel(9, "Master", "Stockfish skill 18, looking deep.", 18, 15, 2500),
            new BotLevel(10, "Grandmaster", "Full-strength Stockfish with a deep search. Good luck.", 20, 18, 2900));

    public static BotLevel of(int level) {
        return ALL.stream().filter(b -> b.level == level).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("No bot level " + level + " (choose 1-" + ALL.size() + ")"));
    }
}
