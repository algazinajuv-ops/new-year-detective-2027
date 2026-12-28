ALTER TABLE rooms ADD COLUMN case_id TEXT;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN rules_version INTEGER;
--> statement-breakpoint
ALTER TABLE rooms ADD COLUMN closed_at INTEGER;
