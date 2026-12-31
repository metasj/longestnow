-- The Tally's one table: a named counter per row. Keys are described in lib/tally.js.
CREATE TABLE IF NOT EXISTS tally (k TEXT PRIMARY KEY, n INTEGER NOT NULL);
-- Feedback from the sidebar link (lib/feedback.js): when, which page, any name given, and the note.
CREATE TABLE IF NOT EXISTS feedback (t TEXT NOT NULL, page TEXT NOT NULL, name TEXT, text TEXT NOT NULL);
-- The Gatehouse (worker/tally/gate.mjs): comments waiting for review, and used passes and missed puzzles.
CREATE TABLE IF NOT EXISTS gate_pending (id TEXT PRIMARY KEY, post TEXT NOT NULL, page TEXT, author TEXT NOT NULL, body TEXT NOT NULL, anchor TEXT, t TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gate_spent (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL);
-- Suggestions (2026-12-20): a reader's new text for one section of a page, held like a comment until the Trowel applies it.
CREATE TABLE IF NOT EXISTS gate_suggest (id TEXT PRIMARY KEY, post TEXT NOT NULL, page TEXT, source TEXT NOT NULL, section INTEGER NOT NULL, heading TEXT, base TEXT NOT NULL, body TEXT NOT NULL, summary TEXT, author TEXT NOT NULL, t TEXT NOT NULL);
-- Signing in (2026-12-31, worker/tally/keys.mjs): who holds a passkey, one-time invitations, and sessions.
CREATE TABLE IF NOT EXISTS gate_keepers (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, cred TEXT NOT NULL UNIQUE, pubkey TEXT NOT NULL, t TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gate_invites (k TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS gate_sessions (k TEXT PRIMARY KEY, keeper TEXT NOT NULL, expires INTEGER NOT NULL);
