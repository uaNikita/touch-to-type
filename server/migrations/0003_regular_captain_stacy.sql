-- hand-added. `typing_sessions.mode` carries no check constraint, so nothing here would fail
-- over a stale value — it would just quietly stop matching: the statistic page filters by mode,
-- and every session typed before the rename says 'text', which is no longer a mode the filter
-- can offer. renaming the history is what keeps those sessions reachable.
UPDATE "typing_sessions" SET "mode" = 'practice' WHERE "mode" = 'text';--> statement-breakpoint
ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_mode";--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "mode";