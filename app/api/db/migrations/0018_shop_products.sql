CREATE TABLE "shop_products" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name" varchar(120) NOT NULL,
	"price" integer NOT NULL,
	"short" varchar(400) NOT NULL,
	"about" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"care" text DEFAULT '' NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"kind" varchar(20) DEFAULT 'tee' NOT NULL,
	"color" varchar(9) DEFAULT '#0F5E2D' NOT NULL,
	"crest" varchar(10),
	"chart" varchar(20),
	"unit" varchar(60),
	"sold_out" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "shop_products_slug_unique" ON "shop_products" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "shop_products_sort_idx" ON "shop_products" USING btree ("sort_order");--> statement-breakpoint
-- The range the shop showed when it was a file (shopCatalog.ts), so the shop looks the same after this migration.
INSERT INTO "shop_products" ("slug", "name", "price", "kind", "color", "crest", "chart", "unit", "sold_out", "sort_order", "short", "about", "care") VALUES
('columban-polo', 'Columban Polo', 1099, 'polo', '#0F5E2D', 'gold', 'polo', NULL, false, 10, 'A smart polo with the OCA crest embroidered on the chest. Made for the golf course, the dinner table and everything in between.', '["Soft cotton piqué, regular fit", "Crest embroidered on the left chest", "Easy to wash and wear"]'::jsonb, 'Machine wash cold with similar colours. Do not bleach. Iron on low heat, away from the embroidery.'),
('heritage-tee', 'Heritage Tee', 599, 'tee', '#0F5E2D', NULL, 'tee', NULL, false, 20, 'A relaxed round-neck tee with the crest printed on the chest. The one you will reach for every weekend.', '["Soft cotton jersey, relaxed fit", "Crest printed on the chest", "Pre-washed to keep its shape"]'::jsonb, 'Machine wash cold, inside out. Do not bleach. Tumble dry low.'),
('oca-hoodie', 'OCA Hoodie', 1799, 'hoodie', '#2E3432', NULL, 'hoodie', NULL, false, 30, 'A warm, heavyweight hoodie with a front pocket and the crest on the chest. Made for December mornings.', '["Brushed fleece lining, relaxed fit", "Crest printed on the chest", "Front pocket and drawstring hood"]'::jsonb, 'Machine wash cold, inside out. Do not bleach. Dry flat or tumble dry low.'),
('crest-cap', 'Crest Cap', 449, 'cap', '#0F5E2D', 'gold', NULL, 'Adjustable, fits most', false, 40, 'A classic six-panel cap with the crest embroidered on the front and an adjustable strap at the back.', '["Cotton twill, six panels", "Crest embroidered on the front", "Adjustable strap, fits most"]'::jsonb, 'Spot clean or hand wash. Do not machine wash. Air dry.'),
('crest-mug', 'Crest Mug', 399, 'mug', '#F4F4EF', NULL, NULL, '325 ml', false, 50, 'A glossy ceramic mug with the crest on the side. Your desk deserves it.', '["Glazed ceramic, 325 ml", "Crest printed on the side", "Dishwasher and microwave safe"]'::jsonb, 'Dishwasher safe. Hand wash to keep the print bright for longer.'),
('steel-bottle', 'Steel Bottle', 749, 'bottle', '#0F5E2D', NULL, NULL, '750 ml', false, 60, 'A matte steel bottle with the crest and OCA lettering. Good for the golf course and the long drive home.', '["Stainless steel, 750 ml", "Crest and OCA lettering on the front", "Leak-proof screw cap"]'::jsonb, 'Hand wash with warm soapy water. Not dishwasher safe.'),
('everyday-tote', 'Everyday Tote', 399, 'tote', '#EDE6D3', NULL, NULL, 'One size', false, 70, 'A sturdy canvas tote with the crest and “Old Columbans” printed on the front. Big enough for the gym kit or the groceries.', '["Heavy cotton canvas", "Crest and name printed on the front", "Long handles, fits over the shoulder"]'::jsonb, 'Hand wash cold. Dry in the shade.'),
('oca-notebook', 'OCA Notebook', 299, 'notebook', '#1B2A49', 'gold', NULL, 'A5', true, 80, 'A hard-cover A5 notebook with a gold-foil crest and an elastic closure. For notes, plans and the odd speech.', '["A5, hard cover, 192 ruled pages", "Gold-foil crest on the cover", "Elastic closure and ribbon marker"]'::jsonb, 'Keep dry.')
ON CONFLICT ("slug") DO NOTHING;
