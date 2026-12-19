-- The Tally's one table: a named counter per row. Keys are described in lib/tally.js.
CREATE TABLE IF NOT EXISTS tally (k TEXT PRIMARY KEY, n INTEGER NOT NULL);
