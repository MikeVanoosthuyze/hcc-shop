ALTER TABLE "products" ADD COLUMN "collection" text DEFAULT 'og' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;