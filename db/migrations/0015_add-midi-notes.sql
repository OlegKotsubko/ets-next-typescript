CREATE TABLE "midi_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"project_id" integer NOT NULL,
	"overlay_id" integer NOT NULL,
	"name" text NOT NULL,
	"color" integer DEFAULT 1 NOT NULL,
	"action" text NOT NULL,
	"note" integer NOT NULL,
	"velocity" integer NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "midi_notes" ADD CONSTRAINT "midi_notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midi_notes" ADD CONSTRAINT "midi_notes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midi_notes" ADD CONSTRAINT "midi_notes_overlay_id_rundown_overlays_id_fk" FOREIGN KEY ("overlay_id") REFERENCES "public"."rundown_overlays"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "midi_notes_list_idx" ON "midi_notes" USING btree ("project_id","user_id","order");