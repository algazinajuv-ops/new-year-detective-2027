CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  nickname TEXT CHECK (nickname IS NULL OR length(nickname) <= 40),
  liked TEXT CHECK (liked IS NULL OR length(liked) <= 1000),
  confusing TEXT CHECK (confusing IS NULL OR length(confusing) <= 1000),
  comment TEXT CHECK (comment IS NULL OR length(comment) <= 1000),
  created_at INTEGER NOT NULL
);
