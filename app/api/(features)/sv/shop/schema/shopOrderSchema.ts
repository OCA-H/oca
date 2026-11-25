import { pgTable, serial, varchar, integer, timestamp, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";
import { users } from "../../../(pview)/auth/schema/userSchema";

/**
 * One row per shop order, placed by a signed-in member. Created as "pending" before the member is
 * sent to CCAvenue, then set to "paid", "failed" or "cancelled" from the gateway's response (or
 * "rejected" by an admin), exactly like contributions and pass bookings.
 *
 * Once paid, the Secretariat moves it along `delivery_status`: "processing" (paid, being packed),
 * then "shipped", then "delivered". The delivery details are a copy taken at the time: the parcel
 * goes where the member asked, even if their profile changes later. Rows are never deleted with the
 * member: they are financial records.
 */
export const shopOrders = pgTable(
  "shop_orders",
  {
    id: serial("id").primaryKey(),
    orderId: varchar("order_id", { length: 30 }).notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    /** "Buy now" (one item, the cart left alone) or "cart" (everything in the cart). */
    source: varchar("source", { length: 10 }).notNull().default("cart"),
    /** Sum of the items, in whole rupees. */
    itemTotal: integer("item_total").notNull(),
    deliveryCharge: integer("delivery_charge").notNull().default(0),
    /** What was charged: item_total + delivery_charge. */
    amount: integer("amount").notNull(),
    currency: varchar("currency", { length: 10 }).notNull().default("INR"),
    itemCount: integer("item_count").notNull(),

    fullName: varchar("full_name", { length: 160 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    mobile: varchar("mobile", { length: 20 }).notNull(),
    addressLine1: varchar("address_line1", { length: 200 }).notNull(),
    addressLine2: varchar("address_line2", { length: 200 }),
    city: varchar("city", { length: 100 }).notNull(),
    state: varchar("state", { length: 100 }).notNull(),
    pincode: varchar("pincode", { length: 10 }).notNull(),

    status: varchar("status", { length: 30 }).notNull().default("pending"),
    trackingId: varchar("tracking_id", { length: 50 }),
    bankRefNo: varchar("bank_ref_no", { length: 100 }),
    paymentMode: varchar("payment_mode", { length: 50 }),
    gatewayStatus: varchar("gateway_status", { length: 30 }),
    gatewayMessage: varchar("gateway_message", { length: 255 }),
    gatewayResponse: jsonb("gateway_response").$type<Record<string, string>>(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    confirmationEmailSentAt: timestamp("confirmation_email_sent_at", { withTimezone: true }),

    /** "processing", "shipped", "delivered", or "cancelled"; only moves once the order is paid. */
    deliveryStatus: varchar("delivery_status", { length: 20 }).notNull().default("processing"),
    /** What the Secretariat noted when shipping: the courier and its tracking number, say. */
    deliveryNote: varchar("delivery_note", { length: 255 }),
    shippedAt: timestamp("shipped_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),

    /** Set when an admin cancels a paid order (delivery_status becomes "cancelled"). */
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelReason: varchar("cancel_reason", { length: 255 }),
    /**
     * The refund: null (none), "processing" (claimed while CCAvenue is asked, so two admins cannot
     * refund at once) or "refunded". The payment status stays "paid": the money was received, and the
     * payment check must never read CCAvenue's "Refunded" as a failed payment.
     */
    refundStatus: varchar("refund_status", { length: 20 }),
    refundAmount: integer("refund_amount"),
    /** "ccavenue" (sent back through the gateway) or "manual" (returned another way, recorded here). */
    refundMethod: varchar("refund_method", { length: 20 }),
    /** Our refund reference sent to CCAvenue, or the bank / UPI reference of a manual refund. */
    refundReference: varchar("refund_reference", { length: 60 }),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    refundedBy: varchar("refunded_by", { length: 160 }),
    refundResponse: jsonb("refund_response").$type<Record<string, string>>(),

    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("shop_orders_order_id_unique").on(table.orderId),
    index("shop_orders_user_id_idx").on(table.userId),
    index("shop_orders_status_idx").on(table.status),
  ]
);

/**
 * What an order bought, one row per product and size. Name and price are copied from the catalogue
 * when the order is placed, so the order shows what was paid even after the range changes.
 */
export const shopOrderItems = pgTable(
  "shop_order_items",
  {
    id: serial("id").primaryKey(),
    shopOrderId: integer("shop_order_id")
      .notNull()
      .references(() => shopOrders.id, { onDelete: "cascade" }),
    productSlug: varchar("product_slug", { length: 60 }).notNull(),
    productName: varchar("product_name", { length: 120 }).notNull(),
    /** "M" for a sized product, null otherwise. */
    size: varchar("size", { length: 10 }),
    /** "325 ml", "One size": what a product without sizes comes in. */
    unit: varchar("unit", { length: 60 }),
    unitPrice: integer("unit_price").notNull(),
    quantity: integer("quantity").notNull(),
    lineTotal: integer("line_total").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [index("shop_order_items_order_idx").on(table.shopOrderId)]
);

export type ShopOrder = typeof shopOrders.$inferSelect;
export type NewShopOrder = typeof shopOrders.$inferInsert;
export type ShopOrderItem = typeof shopOrderItems.$inferSelect;
export type NewShopOrderItem = typeof shopOrderItems.$inferInsert;

export type ShopPaymentStatus = "pending" | "paid" | "failed" | "cancelled" | "rejected";
/** The steps an admin moves a paid order through. "cancelled" is set only by cancelling it. */
export const SHOP_DELIVERY_STATUSES = ["processing", "shipped", "delivered"] as const;
export type ShopDeliveryStatus = (typeof SHOP_DELIVERY_STATUSES)[number] | "cancelled";

/** An order with what it bought, as the service, the email and the pages need it. */
export type ShopOrderWithItems = ShopOrder & { items: ShopOrderItem[] };
