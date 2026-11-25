CREATE TABLE "shop_order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"shop_order_id" integer NOT NULL,
	"product_slug" varchar(60) NOT NULL,
	"product_name" varchar(120) NOT NULL,
	"size" varchar(10),
	"unit" varchar(60),
	"unit_price" integer NOT NULL,
	"quantity" integer NOT NULL,
	"line_total" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" varchar(30) NOT NULL,
	"user_id" integer NOT NULL,
	"source" varchar(10) DEFAULT 'cart' NOT NULL,
	"item_total" integer NOT NULL,
	"delivery_charge" integer DEFAULT 0 NOT NULL,
	"amount" integer NOT NULL,
	"currency" varchar(10) DEFAULT 'INR' NOT NULL,
	"item_count" integer NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"email" varchar(255) NOT NULL,
	"mobile" varchar(20) NOT NULL,
	"address_line1" varchar(200) NOT NULL,
	"address_line2" varchar(200),
	"city" varchar(100) NOT NULL,
	"state" varchar(100) NOT NULL,
	"pincode" varchar(10) NOT NULL,
	"status" varchar(30) DEFAULT 'pending' NOT NULL,
	"tracking_id" varchar(50),
	"bank_ref_no" varchar(100),
	"payment_mode" varchar(50),
	"gateway_status" varchar(30),
	"gateway_message" varchar(255),
	"gateway_response" jsonb,
	"paid_at" timestamp with time zone,
	"confirmation_email_sent_at" timestamp with time zone,
	"delivery_status" varchar(20) DEFAULT 'processing' NOT NULL,
	"delivery_note" varchar(255),
	"shipped_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shop_order_items" ADD CONSTRAINT "shop_order_items_shop_order_id_shop_orders_id_fk" FOREIGN KEY ("shop_order_id") REFERENCES "public"."shop_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_orders" ADD CONSTRAINT "shop_orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shop_order_items_order_idx" ON "shop_order_items" USING btree ("shop_order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shop_orders_order_id_unique" ON "shop_orders" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "shop_orders_user_id_idx" ON "shop_orders" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "shop_orders_status_idx" ON "shop_orders" USING btree ("status");