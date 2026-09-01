-- the clamp is hand-written and no diff would produce it. until this constraint existed the
-- column took any integer at all: PATCH /api/user checked the *keys* it was sent and not their
-- values, so a client could store a beat of 0 or of a day. a row like that would make the
-- ALTER below fail on a database that has one, which is the one thing this migration must not
-- do — so anything outside the range is pulled to the nearest end of it first.
UPDATE "user_settings" SET "metronome_interval" = 300 WHERE "metronome_interval" < 300;--> statement-breakpoint
UPDATE "user_settings" SET "metronome_interval" = 2000 WHERE "metronome_interval" > 2000;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_metronome_interval" CHECK ("user_settings"."metronome_interval" between 300 and 2000);
