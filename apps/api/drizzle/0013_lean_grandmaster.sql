CREATE TABLE "alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"channel" text NOT NULL,
	"status" text NOT NULL,
	"content" text,
	"sent_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alerts_user_date_channel_unique" UNIQUE("user_id","local_date","channel"),
	CONSTRAINT "alerts_channel" CHECK ("alerts"."channel" in ('web', 'telegram')),
	CONSTRAINT "alerts_status" CHECK ("alerts"."status" in ('pending', 'sending', 'sent', 'failed', 'unknown', 'skipped'))
);
--> statement-breakpoint
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;