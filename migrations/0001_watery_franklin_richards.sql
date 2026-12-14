ALTER TABLE "session_exercises" ADD COLUMN "block_label" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "session_exercises" ADD COLUMN "group_type" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "session_exercises" ADD COLUMN "group_id" text DEFAULT '' NOT NULL;