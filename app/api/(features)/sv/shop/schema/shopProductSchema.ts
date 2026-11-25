import { pgTable, serial, varchar, integer, boolean, text, timestamp, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";

/**
 * The shop's range, one row per product, edited in the OCA admin console (Shop Products). The shop
 * pages read it (cached until a product is saved) and checkout prices every order from it.
 *
 * Orders copy a product's name and price when they are placed, so editing or deleting a product
 * never changes an order already made. The slug is the product's address (/sv/shop/products/{slug})
 * and is what carts and orders refer to, so it does not change once the product is created.
 */
export const shopProducts = pgTable(
  "shop_products",
  {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 60 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    /** Whole rupees, inclusive of everything; delivery is SHOP_SETTINGS.deliveryCharge. */
    price: integer("price").notNull(),
    /** The line under the price. */
    short: varchar("short", { length: 400 }).notNull(),
    /** "About this product": one point each. */
    about: jsonb("about").$type<string[]>().notNull().default([]),
    care: text("care").notNull().default(""),
    /** Uploaded photos, first one is the main picture: /api/shop/media/{name} addresses. */
    images: jsonb("images").$type<string[]>().notNull().default([]),
    /** The drawing shown while the product has no photo (see the shop's productArt). */
    kind: varchar("kind", { length: 20 }).notNull().default("tee"),
    color: varchar("color", { length: 9 }).notNull().default("#0F5E2D"),
    /** "gold" draws the crest in gold on the drawing. */
    crest: varchar("crest", { length: 10 }),
    /** A size chart (SIZE_CHARTS) for a product sold in sizes; null for one-size products. */
    chart: varchar("chart", { length: 20 }),
    /** What a one-size product comes in: "325 ml", "Adjustable, fits most". */
    unit: varchar("unit", { length: 60 }),
    soldOut: boolean("sold_out").notNull().default(false),
    /** Hidden products stay in the console but are not shown or sold in the shop. */
    active: boolean("active").notNull().default(true),
    /** Lower comes first in the shop. */
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("shop_products_slug_unique").on(table.slug), index("shop_products_sort_idx").on(table.sortOrder)]
);

export type ShopProductRow = typeof shopProducts.$inferSelect;
export type NewShopProductRow = typeof shopProducts.$inferInsert;
