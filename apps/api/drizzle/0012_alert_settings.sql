CREATE TABLE "alert_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"send_at" text NOT NULL,
	"timezone" text NOT NULL,
	"quiet_from" text,
	"quiet_to" text,
	"channels" text[] NOT NULL,
	"locale" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "alert_settings_send_at_format" CHECK ("alert_settings"."send_at" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
	CONSTRAINT "alert_settings_locale" CHECK ("alert_settings"."locale" in ('uk', 'en')),
	CONSTRAINT "alert_settings_quiet_pair" CHECK (("alert_settings"."quiet_from" is null) = ("alert_settings"."quiet_to" is null))
);
--> statement-breakpoint
ALTER TABLE "alert_settings" ADD CONSTRAINT "alert_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;