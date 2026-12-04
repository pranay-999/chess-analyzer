-- Migration #10: your look settings, saved with your account (Phase 28), so they follow you to
-- another browser or your phone. A small JSON text, e.g. {"theme":"ocean","board":"ice",…};
-- the browser decides what's in it, the server only stores it for its owner.
-- (Online play was removed in this phase; its table online_games is left in place, unused.)

ALTER TABLE users ADD COLUMN settings TEXT;
