-- Phase 36: every finished bot game is stored (source = 'BOT').
-- owner_id = the account that played it (NULL when not logged in: the browser remembers those games' ids).
-- ON DELETE SET NULL: deleting an account keeps its games, just without an owner.
ALTER TABLE games ADD COLUMN owner_id BIGINT REFERENCES users (id) ON DELETE SET NULL;

-- "My bot games, newest first" is the only query on it.
CREATE INDEX idx_games_owner_played ON games (owner_id, played_at DESC) WHERE source = 'BOT';
