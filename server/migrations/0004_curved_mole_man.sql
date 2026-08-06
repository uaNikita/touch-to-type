-- written by hand: no schema diff produces it, because `mode` is a text column and its
-- values are the client's vocabulary rather than the table's. the syllable mode became the
-- learn mode, and the sessions typed in it are that mode's own history — left as they are,
-- they would be filed under a mode no page offers and invisible behind the statistic
-- page's filter, which only knows the three modes that exist.
UPDATE "typing_sessions" SET "mode" = 'learn' WHERE "mode" = 'syllable';--> statement-breakpoint
CREATE TABLE "learn_letters" (
	"user_id" text NOT NULL,
	"character" text NOT NULL,
	"typed" integer DEFAULT 0 NOT NULL,
	"mistakes" integer DEFAULT 0 NOT NULL,
	"accuracy" real DEFAULT 1 NOT NULL,
	"mastery" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "learn_letters_user_id_character_pk" PRIMARY KEY("user_id","character")
);
--> statement-breakpoint
CREATE TABLE "learn_progress" (
	"user_id" text PRIMARY KEY NOT NULL,
	"level" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "learn_progress_level" CHECK ("learn_progress"."level" >= 1)
);
--> statement-breakpoint
ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_syllable_mode";--> statement-breakpoint
ALTER TABLE "learn_letters" ADD CONSTRAINT "learn_letters_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "syllable_mode";--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "fingers_max_letters_in_word";--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "fingers_set_size";--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "free_max_letters_in_word";--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "free_letters";