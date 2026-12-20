-- The Tally's one table: a named counter per row. Keys are described in lib/tally.js.
CREATE TABLE IF NOT EXISTS tally (k TEXT PRIMARY KEY, n INTEGER NOT NULL);
-- Feedback from the sidebar link (lib/feedback.js): when, which page, any name given, and the note.
CREATE TABLE IF NOT EXISTS feedback (t TEXT NOT NULL, page TEXT NOT NULL, name TEXT, text TEXT NOT NULL);
