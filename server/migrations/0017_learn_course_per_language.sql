-- a learn course per language. both tables gain the language, and it joins each primary key:
-- the marks are in both courses, so (user, character) could no longer name one row.
--
-- edited by hand in two places. drizzle-kit wrote the columns as NOT NULL with no default, which
-- cannot be added over the rows already there — every one of them is english's, the only course
-- there was — so each is added with that default and the default dropped again, leaving the
-- schema's own shape. and it could not name learn_progress's old primary key, which postgres
-- called learn_progress_pkey when 0004 declared it on the column.

ALTER TABLE "learn_letters" ADD COLUMN "language" text DEFAULT 'english' NOT NULL;--> statement-breakpoint
ALTER TABLE "learn_letters" ALTER COLUMN "language" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "learn_progress" ADD COLUMN "language" text DEFAULT 'english' NOT NULL;--> statement-breakpoint
ALTER TABLE "learn_progress" ALTER COLUMN "language" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "learn_letters" DROP CONSTRAINT "learn_letters_user_id_character_pk";--> statement-breakpoint
ALTER TABLE "learn_progress" DROP CONSTRAINT "learn_progress_pkey";--> statement-breakpoint
ALTER TABLE "learn_letters" ADD CONSTRAINT "learn_letters_user_id_language_character_pk" PRIMARY KEY("user_id","language","character");--> statement-breakpoint
ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_user_id_language_pk" PRIMARY KEY("user_id","language");--> statement-breakpoint
ALTER TABLE "learn_letters" ADD CONSTRAINT "learn_letters_language" CHECK ("learn_letters"."language" in ('english', 'russian'));--> statement-breakpoint
ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_language" CHECK ("learn_progress"."language" in ('english', 'russian'));
