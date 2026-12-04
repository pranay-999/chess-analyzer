-- Migration #9: the time left after every move of an online game (Phase 26), so the stored copy
-- for analysis gets %clk comments and the review can show how long each move took.

ALTER TABLE online_games ADD COLUMN clocks TEXT NOT NULL DEFAULT '';   -- "298000 297500 …" (ms), like `moves`
