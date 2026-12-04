package com.chessanalyzer.chess;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Clock times inside PGN comments. Chess.com and Lichess write the time left after every move:
 *
 * <pre>1. e4 {[%clk 0:09:58.1]} 1... e5 {[%clk 0:09:57]}</pre>
 *
 * From those and the [TimeControl "600+5"] header (600 s, +5 s per move) we can work out how long
 * each move took: (the mover's clock before) − (clock after) + increment.
 * PgnParser ignores comments; this class reads only the clocks, so neither has to know about the other.
 */
public final class PgnClocks {

    private static final Pattern CLK = Pattern.compile("\\[%clk\\s+(\\d+):(\\d{1,2}):(\\d{1,2}(?:\\.\\d+)?)]");
    private static final Pattern TIME_CONTROL = Pattern.compile("^(\\d+)(?:\\+(\\d+))?$");   // "600" or "600+5"

    private PgnClocks() {
    }

    /** Milliseconds left after each move of the main line (null where a move has no clock comment). */
    public static List<Long> remainingAfterEachMove(String pgn) {
        List<Long> clocks = new ArrayList<>();
        String moveText = moveText(pgn);
        boolean inComment = false;
        int variationDepth = 0;
        StringBuilder comment = new StringBuilder();
        StringBuilder token = new StringBuilder();
        for (char c : (moveText + " ").toCharArray()) {
            if (inComment) {
                if (c == '}') {
                    inComment = false;
                    Matcher m = CLK.matcher(comment);
                    if (m.find() && !clocks.isEmpty() && variationDepth == 0) {
                        clocks.set(clocks.size() - 1, toMillis(m));   // belongs to the move just before it
                    }
                    comment.setLength(0);
                } else {
                    comment.append(c);
                }
            } else if (c == '{') {
                endToken(token, clocks, variationDepth);
                inComment = true;
            } else if (c == '(') {
                endToken(token, clocks, variationDepth);
                variationDepth++;
            } else if (c == ')') {
                endToken(token, clocks, variationDepth);
                variationDepth--;
            } else if (Character.isWhitespace(c)) {
                endToken(token, clocks, variationDepth);
            } else {
                token.append(c);
            }
        }
        return clocks;
    }

    /**
     * Milliseconds each move took, or an empty list when we can't tell (no clocks, or a daily
     * game like "1/86400" where moves take days). Entries can be null where a clock is missing.
     */
    public static List<Long> timeSpent(String pgn, String timeControl) {
        List<Long> clocks = remainingAfterEachMove(pgn);
        Matcher tc = timeControl == null ? null : TIME_CONTROL.matcher(timeControl.trim());
        if (tc == null || !tc.matches() || clocks.stream().allMatch(c -> c == null)) return List.of();
        long base = Long.parseLong(tc.group(1)) * 1000;
        long increment = tc.group(2) == null ? 0 : Long.parseLong(tc.group(2)) * 1000;

        List<Long> spent = new ArrayList<>();
        Long[] before = {base, base};   // [white, black]: the clock before their next move
        for (int i = 0; i < clocks.size(); i++) {
            int side = i % 2;            // games from the standard start: even index = White
            Long after = clocks.get(i);
            spent.add(after == null || before[side] == null ? null : Math.max(0, before[side] - after + increment));
            before[side] = after;
        }
        return spent;
    }

    /** 597_600 ms -> "0:09:57.6", the form %clk uses. */
    public static String format(long ms) {
        long tenths = Math.max(0, ms) / 100;
        long seconds = tenths / 10;
        return String.format("%d:%02d:%02d.%d", seconds / 3600, (seconds / 60) % 60, seconds % 60, tenths % 10);
    }

    private static void endToken(StringBuilder token, List<Long> clocks, int variationDepth) {
        if (token.isEmpty()) return;
        String t = token.toString().replaceFirst("^\\d+\\.+", "");   // "12." / "12..." / "1.e4"
        token.setLength(0);
        if (variationDepth > 0 || t.isEmpty() || t.startsWith("$") || t.equals("1-0") || t.equals("0-1")
                || t.equals("1/2-1/2") || t.equals("*")) {
            return;
        }
        clocks.add(null);   // a move; its clock (if any) comes in the next comment
    }

    private static String moveText(String pgn) {
        StringBuilder text = new StringBuilder();
        for (String line : pgn.split("\\R")) {
            String trimmed = line.trim();
            if (!(trimmed.startsWith("[") && trimmed.endsWith("]") && !trimmed.startsWith("[%"))) {
                text.append(trimmed).append(' ');
            }
        }
        return text.toString();
    }

    private static long toMillis(Matcher m) {
        return Math.round((Long.parseLong(m.group(1)) * 3600 + Long.parseLong(m.group(2)) * 60
                + Double.parseDouble(m.group(3))) * 1000);
    }
}
