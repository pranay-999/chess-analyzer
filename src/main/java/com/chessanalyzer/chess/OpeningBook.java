package com.chessanalyzer.chess;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Known opening theory: about 3,500 named lines from the free Lichess list
 * (src/main/resources/openings/a.tsv … e.tsv, public domain, lichess-org/chess-openings).
 * Each line looks like:   C50 ⇥ Italian Game ⇥ 1. e4 e5 2. Nf3 Nc6 3. Bc4
 *
 * We play every line once and remember each POSITION it passes through. Why positions
 * and not move lists? Transpositions: 1. d4 Nf6 2. c4 e6 and 1. c4 e6 2. d4 Nf6 reach
 * the same position, and both are theory.
 *
 * From the same pass we also keep the opening TREE: for every position, which book moves
 * continue from it and where they lead. That's what the Openings page explores.
 *
 * A position's key is the FEN's first three fields: pieces, side to move, castling rights.
 * We drop the move counters (they differ between transpositions) and the en-passant
 * square: our FENs write it after EVERY double pawn push, so 1. c4 e6 2. d4 d5 would
 * have "d6" while 1. d4 d5 2. c4 e6 has "-", for the same position.
 *
 * Plain Java, no Spring: the data is loaded the first time anyone asks (the "holder"
 * idiom: the JVM runs a class's static initialiser exactly once, thread-safely, on first use).
 */
public final class OpeningBook {

    private OpeningBook() {
    }

    /** One named line from the list. {@code id} is its position in the list (stable while the files don't change). */
    public record Line(int id, String eco, String name, List<String> san) {
    }

    /** A book move from some position, and where it leads. */
    public record Continuation(String uci, String san, String name, String eco, int lines) {
    }

    /** True if this position appears in any known opening line. */
    public static boolean contains(String fen) {
        return Data.POSITIONS.containsKey(key(fen));
    }

    /** The name of the opening that ENDS in this position, e.g. "Italian Game: Two Knights Defense". */
    public static Optional<String> nameOf(String fen) {
        return lineEndingAt(fen).map(Line::name);
    }

    /** The (first) named line that ends exactly in this position. */
    public static Optional<Line> lineEndingAt(String fen) {
        return Optional.ofNullable(Data.ENDS.get(key(fen)));
    }

    /**
     * The most general named line that PASSES THROUGH this position (e.g. "Sicilian Defense"
     * after 1. e4 c5 2. Nf3 d6, which isn't a named position itself).
     */
    public static Optional<Line> lineThrough(String fen) {
        Node node = Data.POSITIONS.get(key(fen));
        return node == null ? Optional.empty() : Optional.of(node.firstLine);
    }

    /** Book moves from this position, the most-played-in-theory first (more lines go through them). */
    public static List<Continuation> continuations(String fen) {
        Node node = Data.POSITIONS.get(key(fen));
        if (node == null) return List.of();
        List<Continuation> result = new ArrayList<>();
        node.children.forEach((uci, child) -> {
            Node next = Data.POSITIONS.get(child.key);
            Line named = Data.ENDS.getOrDefault(child.key, next.firstLine);
            result.add(new Continuation(uci, child.san, named.name(), named.eco(), next.lineCount));
        });
        result.sort(Comparator.comparingInt(Continuation::lines).reversed());
        return result;
    }

    public static Optional<Line> line(int id) {
        return id >= 0 && id < Data.LINES.size() ? Optional.of(Data.LINES.get(id)) : Optional.empty();
    }

    /**
     * Lines whose name (or ECO code) contains every word of the query, shortest lines first
     * (so "Sicilian" lists "Sicilian Defense" before its sub-variations).
     */
    public static List<Line> search(String query, int limit) {
        String[] words = query == null ? new String[0] : query.toLowerCase(Locale.ROOT).trim().split("\\s+");
        return Data.LINES.stream()
                .filter(l -> {
                    String text = (l.eco() + " " + l.name()).toLowerCase(Locale.ROOT);
                    return Arrays.stream(words).allMatch(text::contains);
                })
                .sorted(Comparator.comparingInt((Line l) -> l.san().size()).thenComparing(Line::name))
                .limit(limit)
                .toList();
    }

    /**
     * Every line of one opening: the line called exactly `name`, and all its variations
     * ("Sicilian Defense" → "Sicilian Defense: Najdorf Variation", "…, English Attack", …).
     */
    public static List<Line> family(String name) {
        String n = name == null ? "" : name.trim().toLowerCase(Locale.ROOT);
        if (n.isEmpty()) return List.of();
        return Data.LINES.stream()
                .filter(l -> {
                    String ln = l.name().toLowerCase(Locale.ROOT);
                    return ln.equals(n) || ln.startsWith(n + ":") || ln.startsWith(n + ",");
                })
                .toList();
    }

    /** The book's position key: pieces, side to move and castling (see the class comment). */
    public static String key(String fen) {
        String[] parts = fen.split(" ");
        return parts.length < 3 ? fen : String.join(" ", parts[0], parts[1], parts[2]);
    }

    /** One position in the tree: how many lines pass through it, the first of them, and the moves out of it. */
    private static final class Node {
        final Line firstLine;                                       // the list goes general -> specific
        final Map<String, Child> children = new LinkedHashMap<>();  // uci -> where it leads (insertion order kept)
        int lineCount;

        Node(Line firstLine) {
            this.firstLine = firstLine;
        }
    }

    private record Child(String san, String key) {
    }

    /** Loaded on first use (see class comment). */
    private static final class Data {
        static final List<Line> LINES = new ArrayList<>();
        static final Map<String, Node> POSITIONS = new HashMap<>();
        static final Map<String, Line> ENDS = new HashMap<>();

        static {
            for (String file : new String[] {"a", "b", "c", "d", "e"}) {
                load("/openings/" + file + ".tsv");
            }
        }

        private static void load(String resource) {
            try (InputStream in = OpeningBook.class.getResourceAsStream(resource)) {
                if (in == null) throw new IllegalStateException("Missing " + resource);
                BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8));
                reader.readLine(); // header: eco, name, pgn
                for (String row = reader.readLine(); row != null; row = reader.readLine()) {
                    String[] cols = row.split("\t");
                    if (cols.length == 3) addLine(cols[0], cols[1], cols[2]);
                }
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }

        private static void addLine(String eco, String name, String moves) {
            List<String> san = Arrays.stream(moves.split(" ")).filter(t -> !t.endsWith(".")).toList(); // drop "1."
            Line line = new Line(LINES.size(), eco, name, san);
            LINES.add(line);

            Board board = Board.startingPosition();
            Node node = visit(key(board.toFen()), line);
            for (String token : san) {
                Move move = San.fromSan(board, token);
                board = board.makeMove(move);
                String next = key(board.toFen());
                node.children.putIfAbsent(move.toUci(), new Child(token, next));
                node = visit(next, line);
            }
            ENDS.putIfAbsent(key(board.toFen()), line);
        }

        private static Node visit(String key, Line line) {
            Node node = POSITIONS.computeIfAbsent(key, k -> new Node(line));
            node.lineCount++;
            return node;
        }
    }
}
