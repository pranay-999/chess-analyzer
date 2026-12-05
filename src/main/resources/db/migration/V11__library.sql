-- Migration #11: your library (Phase 30): analyses you saved from the analysis board, and named
-- collections of games. Both belong to an account (deleted with it: ON DELETE CASCADE).

CREATE TABLE saved_analyses (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(100) NOT NULL,
    start_fen  VARCHAR(100) NOT NULL,              -- the position the analysis starts from
    moves      TEXT         NOT NULL DEFAULT '',   -- UCI moves from there, space-separated
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX idx_saved_analyses_user ON saved_analyses(user_id, created_at DESC);

CREATE TABLE collections (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(80) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, name)
);

-- The many-to-many link: a collection has many games, a game can be in many collections.
CREATE TABLE collection_games (
    collection_id BIGINT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    game_id       BIGINT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    PRIMARY KEY (collection_id, game_id)
);
