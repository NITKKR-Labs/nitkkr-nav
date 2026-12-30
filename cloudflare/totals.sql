-- One row per game launch day in India. No visits or events table.
CREATE TABLE IF NOT EXISTS game_days (
  day TEXT PRIMARY KEY CHECK(length(day)=10),
  counts TEXT NOT NULL CHECK(json_valid(counts) AND json_type(counts)='object'),
  batches INTEGER NOT NULL CHECK(batches>0)
) WITHOUT ROWID;
