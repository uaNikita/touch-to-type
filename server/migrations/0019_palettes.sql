-- which palette each of the two themes wears. every row starts on ours, which is what it was
-- wearing before there was a choice.

ALTER TABLE "user_settings" ADD COLUMN "light_palette" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "dark_palette" text DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_light_palette" CHECK ("user_settings"."light_palette" in ('default', 'github', 'catppuccin', 'solarized', 'gruvbox'));--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_dark_palette" CHECK ("user_settings"."dark_palette" in ('default', 'github', 'catppuccin', 'gruvbox', 'solarized', 'dracula'));