ALTER TABLE "user_settings" ADD COLUMN "speed_unit" text DEFAULT 'locale' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "metronome_volume" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "line_size" text DEFAULT 'regular' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_board" text DEFAULT 'everywhere' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_miss_sound" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_volume" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_speed_unit" CHECK ("user_settings"."speed_unit" in ('locale', 'wpm', 'cpm'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_line_size" CHECK ("user_settings"."line_size" in ('small', 'regular', 'large'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_keypad_board" CHECK ("user_settings"."keypad_board" in ('everywhere', 'learn'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_metronome_volume" CHECK ("user_settings"."metronome_volume" between 10 and 100);--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_keypad_volume" CHECK ("user_settings"."keypad_volume" between 10 and 100);