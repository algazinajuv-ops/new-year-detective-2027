ALTER TABLE players ADD COLUMN personal_done INTEGER NOT NULL DEFAULT 0 CHECK(personal_done BETWEEN 0 AND 40);
--> statement-breakpoint
ALTER TABLE players ADD COLUMN personal_hint INTEGER NOT NULL DEFAULT 0 CHECK(personal_hint BETWEEN 0 AND 2);
