-- hand-added, and the one destructive statement in the pair of migrations that turns `texts`
-- from per-user content into a shared catalogue. 0001 dropped the three columns that made a
-- row somebody's; what is left is rows with nothing but an id, and the three columns below
-- are NOT NULL with no default, so they cannot be added over them. the rows are what the
-- catalogue replaces, and dropping them is deliberate rather than incidental.
DELETE FROM "texts";--> statement-breakpoint
ALTER TABLE "texts" ADD COLUMN "content" text NOT NULL;--> statement-breakpoint
ALTER TABLE "texts" ADD COLUMN "source" text NOT NULL;--> statement-breakpoint
ALTER TABLE "texts" ADD COLUMN "language" text NOT NULL;--> statement-breakpoint
ALTER TABLE "texts" ADD CONSTRAINT "texts_source" CHECK ("texts"."source" in ('quotes', 'motivational', 'random-words'));--> statement-breakpoint
ALTER TABLE "texts" ADD CONSTRAINT "texts_language" CHECK ("texts"."language" in ('english', 'russian'));--> statement-breakpoint
ALTER TABLE "texts" ADD CONSTRAINT "texts_content_length" CHECK (char_length("texts"."content") between 100 and 200);