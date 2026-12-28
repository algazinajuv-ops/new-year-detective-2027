ALTER TABLE rooms ADD COLUMN party_size INTEGER CHECK(party_size BETWEEN 2 AND 15);
--> statement-breakpoint
ALTER TABLE players ADD COLUMN display_name TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN avatar TEXT;
--> statement-breakpoint
ALTER TABLE players ADD COLUMN name_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS players_party_name ON players(code,name_key);
