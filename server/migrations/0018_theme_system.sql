-- a third theme, `system`, which follows the visitor's own light-or-dark setting, and is now
-- what a new account starts on. the rows already here keep what they hold: a 'light' cannot
-- say whether it was chosen or only defaulted, and a choice is the one worth keeping.

ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_theme";--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "theme" SET DEFAULT 'system';--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_theme" CHECK ("user_settings"."theme" in ('system', 'light', 'dark'));