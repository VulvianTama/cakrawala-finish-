CREATE INDEX "attendances_date_idx" ON "attendances" USING btree ("date");--> statement-breakpoint
CREATE INDEX "attendances_status_idx" ON "attendances" USING btree ("status");--> statement-breakpoint
CREATE INDEX "attendances_user_id_idx" ON "attendances" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "groups_status_idx" ON "groups" USING btree ("status");--> statement-breakpoint
CREATE INDEX "groups_leader_id_idx" ON "groups" USING btree ("leader_id");--> statement-breakpoint
CREATE INDEX "groups_teacher_id_idx" ON "groups" USING btree ("teacher_id");--> statement-breakpoint
CREATE INDEX "groups_office_id_idx" ON "groups" USING btree ("office_id");--> statement-breakpoint
CREATE INDEX "offices_is_verified_idx" ON "offices" USING btree ("is_verified");--> statement-breakpoint
CREATE INDEX "offices_name_idx" ON "offices" USING btree ("name");--> statement-breakpoint
CREATE INDEX "offices_created_by_idx" ON "offices" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_group_id_idx" ON "users" USING btree ("group_id");--> statement-breakpoint
CREATE INDEX "users_full_name_idx" ON "users" USING btree ("full_name");