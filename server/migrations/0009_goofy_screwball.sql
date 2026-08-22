ALTER TABLE "texts" DROP CONSTRAINT "texts_source";--> statement-breakpoint
-- the delete is hand-written: no diff would produce it, and the new check cannot be added over
-- the rows it would refuse. `random-words` was a line of scraped nouns joined together, and it
-- is gone from the catalogue rather than rewritten. `text_id` is `on delete set null` in both
-- `typing_sessions` and `race_results`, so a session typed on one of these keeps its keystrokes
-- and forgets which text they were.
DELETE FROM "texts" WHERE "source" = 'random-words';--> statement-breakpoint
ALTER TABLE "texts" ADD CONSTRAINT "texts_source" CHECK ("texts"."source" in ('quotes', 'motivational', 'facts'));
