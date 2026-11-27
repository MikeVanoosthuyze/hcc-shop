CREATE TYPE "public"."event_type" AS ENUM('cyclo', 'race');--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"date" timestamp with time zone NOT NULL,
	"type" "event_type" DEFAULT 'cyclo' NOT NULL,
	"distances" text,
	"description" text,
	"is_tentative" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
