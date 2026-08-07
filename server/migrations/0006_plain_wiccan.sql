ALTER TABLE "user_settings" ADD COLUMN "line_font" text DEFAULT 'sans' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "line_weight" integer DEFAULT 400 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "line_whitespace" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "line_whitespace_mark" text DEFAULT 'bullet' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "line_caret" text DEFAULT 'line' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "line_caret_movement" text DEFAULT 'jump' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_design" text DEFAULT 'classic' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_labels" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_finger_colours" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_next_key" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "keypad_sound" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_line_font" CHECK ("user_settings"."line_font" in ('sans', 'serif'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_line_weight" CHECK ("user_settings"."line_weight" in (400, 600));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_line_whitespace_mark" CHECK ("user_settings"."line_whitespace_mark" in ('bar', 'bullet'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_line_caret" CHECK ("user_settings"."line_caret" in ('line', 'block', 'box', 'underline'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_line_caret_movement" CHECK ("user_settings"."line_caret_movement" in ('jump', 'smooth'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_keypad_design" CHECK ("user_settings"."keypad_design" in ('classic', 'plain', 'wash', 'temperature'));