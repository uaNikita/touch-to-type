ALTER TABLE "learn_letters" DROP CONSTRAINT "learn_letters_language";--> statement-breakpoint
ALTER TABLE "learn_progress" DROP CONSTRAINT "learn_progress_language";--> statement-breakpoint
ALTER TABLE "texts" DROP CONSTRAINT "texts_language";--> statement-breakpoint
ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_keyboard";--> statement-breakpoint
ALTER TABLE "learn_letters" ADD CONSTRAINT "learn_letters_language" CHECK ("learn_letters"."language" in ('english', 'russian', 'german'));--> statement-breakpoint
ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_language" CHECK ("learn_progress"."language" in ('english', 'russian', 'german'));--> statement-breakpoint
ALTER TABLE "texts" ADD CONSTRAINT "texts_language" CHECK ("texts"."language" in ('english', 'russian', 'german'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_keyboard" CHECK ("user_settings"."keyboard" in ('english', 'dvorak', 'colemak', 'russian', 'russianMac', 'russianTypewriter', 'german'));