-- no diff would produce this line. the column has been unconstrained since it was created, and
-- PATCH /api/user forwarded whatever the body said, so a row may already hold a name no layout
-- answers for — and the ALTER below would refuse to be created over it. anything unrecognised
-- goes back to the default, which is the only value that is certainly drawable
UPDATE "user_settings" SET "keyboard" = 'english' WHERE "keyboard" NOT IN ('english', 'russian', 'russianTypewriter');
--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_keyboard" CHECK ("user_settings"."keyboard" in ('english', 'russian', 'russianTypewriter'));
