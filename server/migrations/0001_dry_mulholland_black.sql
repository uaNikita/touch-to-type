CREATE TABLE "press_confusions" (
	"session_id" bigint NOT NULL,
	"expected" text NOT NULL,
	"actual" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "press_confusions_session_id_expected_actual_pk" PRIMARY KEY("session_id","expected","actual")
);
--> statement-breakpoint
ALTER TABLE "texts" DROP CONSTRAINT "texts_user_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "user_settings" DROP CONSTRAINT "user_settings_text_selected_id_texts_id_fk";
--> statement-breakpoint
ALTER TABLE "presses" ADD COLUMN "total_ms" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "typing_sessions" ADD COLUMN "text_id" integer;--> statement-breakpoint
ALTER TABLE "press_confusions" ADD CONSTRAINT "press_confusions_session_id_typing_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."typing_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "typing_sessions" ADD CONSTRAINT "typing_sessions_text_id_texts_id_fk" FOREIGN KEY ("text_id") REFERENCES "public"."texts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "texts" DROP COLUMN "user_id";--> statement-breakpoint
ALTER TABLE "texts" DROP COLUMN "typed";--> statement-breakpoint
ALTER TABLE "texts" DROP COLUMN "last";--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN "text_selected_id";