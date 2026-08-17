CREATE TABLE "race_results" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "race_results_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"race_id" text NOT NULL,
	"text_id" integer,
	"animal" text NOT NULL,
	"place" integer NOT NULL,
	"field_size" integer NOT NULL,
	"time_ms" integer,
	"progress" real NOT NULL,
	"finished_at" timestamp (3) with time zone NOT NULL,
	CONSTRAINT "race_results_user_race" UNIQUE("user_id","race_id"),
	CONSTRAINT "race_results_place" CHECK ("race_results"."place" between 1 and "race_results"."field_size"),
	CONSTRAINT "race_results_progress" CHECK ("race_results"."progress" between 0 and 1)
);
--> statement-breakpoint
ALTER TABLE "race_results" ADD CONSTRAINT "race_results_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "race_results" ADD CONSTRAINT "race_results_text_id_texts_id_fk" FOREIGN KEY ("text_id") REFERENCES "public"."texts"("id") ON DELETE set null ON UPDATE no action;