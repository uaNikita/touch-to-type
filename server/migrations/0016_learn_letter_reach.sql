-- how long each letter takes to reach. 0 in both reads as not timed yet: `reachOf` in
-- constants/learn.ts takes such a letter to be at the target, so no saved score moves until
-- its letter comes round.

ALTER TABLE "learn_letters" ADD COLUMN "timed" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "learn_letters" ADD COLUMN "ms" integer DEFAULT 0 NOT NULL;