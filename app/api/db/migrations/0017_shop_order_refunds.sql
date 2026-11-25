ALTER TABLE "shop_orders" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "cancel_reason" varchar(255);--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refund_status" varchar(20);--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refund_amount" integer;--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refund_method" varchar(20);--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refund_reference" varchar(60);--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refunded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refunded_by" varchar(160);--> statement-breakpoint
ALTER TABLE "shop_orders" ADD COLUMN "refund_response" jsonb;