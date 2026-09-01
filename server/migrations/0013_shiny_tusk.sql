CREATE INDEX "race_results_text_id" ON "race_results" USING btree ("text_id");--> statement-breakpoint
CREATE INDEX "typing_sessions_user_text" ON "typing_sessions" USING btree ("user_id","text_id");