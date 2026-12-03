-- Migration #7: your opening repertoire (Phase 23).
-- One row = one opening line you want to know by heart, played from one side, with its own
-- spaced-repetition schedule (like puzzles: know it -> it comes back later and later).

CREATE TABLE repertoire_lines (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR(120),                       -- e.g. "Sicilian Defense: Najdorf Variation" (null if unnamed)
    eco           VARCHAR(3),                         -- e.g. "B90"
    moves         TEXT         NOT NULL,              -- SAN from the start, space-separated: "e4 c5 Nf3 d6 ..."
    color         VARCHAR(5)   NOT NULL,              -- the side YOU play: 'WHITE' or 'BLACK'
    interval_days INT          NOT NULL DEFAULT 0,
    due_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    attempts      INT          NOT NULL DEFAULT 0,
    successes     INT          NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (user_id, moves, color)                    -- the same line twice makes no sense
);

CREATE INDEX idx_repertoire_user_due ON repertoire_lines(user_id, due_at);
