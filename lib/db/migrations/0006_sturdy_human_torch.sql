ALTER TABLE "batches" ADD COLUMN "selling_price" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "stripe_fee" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "fee_refund" integer;