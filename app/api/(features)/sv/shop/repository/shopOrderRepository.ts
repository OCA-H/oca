import "server-only";
import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, ne, or, sum, type SQL } from "drizzle-orm";
import { containsPattern, toPaymentSummary, type PageRequest, type PaymentSummary } from "@/app/api/core/pagination";
import { BaseRepository } from "@/app/api/core/baseRepository";
import {
  shopOrderItems,
  shopOrders,
  type NewShopOrder,
  type NewShopOrderItem,
  type ShopOrder,
  type ShopOrderWithItems,
} from "../schema/shopOrderSchema";

/** An order whose buyer, email, mobile, city, PIN or order number contains the query. */
const searching = (query?: string): SQL | undefined => {
  if (!query) return undefined;
  const pattern = containsPattern(query);
  return or(
    ilike(shopOrders.fullName, pattern),
    ilike(shopOrders.email, pattern),
    ilike(shopOrders.mobile, pattern),
    ilike(shopOrders.orderId, pattern),
    ilike(shopOrders.city, pattern),
    ilike(shopOrders.pincode, pattern)
  );
};

export class ShopOrderRepository extends BaseRepository {
  /** Attaches each order's items, in the order they were bought. */
  private async withItems(orders: ShopOrder[]): Promise<ShopOrderWithItems[]> {
    if (orders.length === 0) return [];
    const items = await this.db
      .select()
      .from(shopOrderItems)
      .where(inArray(shopOrderItems.shopOrderId, orders.map((o) => o.id)))
      .orderBy(asc(shopOrderItems.sortOrder), asc(shopOrderItems.id));
    return orders.map((order) => ({ ...order, items: items.filter((item) => item.shopOrderId === order.id) }));
  }

  async findByOrderId(orderId: string): Promise<ShopOrderWithItems | null> {
    const rows = await this.db.select().from(shopOrders).where(eq(shopOrders.orderId, orderId)).limit(1);
    return rows[0] ? (await this.withItems(rows))[0] : null;
  }

  /** One member's orders, newest first, a page at a time; with how many they have. */
  async findForUser(userId: number, limit: number, offset: number): Promise<{ rows: ShopOrderWithItems[]; total: number }> {
    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(shopOrders)
        .where(eq(shopOrders.userId, userId))
        .orderBy(desc(shopOrders.createdAt), desc(shopOrders.id))
        .limit(limit)
        .offset(offset),
      this.db.select({ total: count() }).from(shopOrders).where(eq(shopOrders.userId, userId)),
    ]);
    return { rows: await this.withItems(rows), total };
  }

  /** One page of every member's orders for the admin console, filtered by payment status and search. */
  async findPage(request: PageRequest): Promise<{ rows: ShopOrderWithItems[]; total: number }> {
    const where = and(request.status ? eq(shopOrders.status, request.status) : undefined, searching(request.query));
    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(shopOrders)
        .where(where)
        .orderBy(desc(shopOrders.createdAt), desc(shopOrders.id))
        .limit(request.pageSize)
        .offset(request.offset),
      this.db.select({ total: count() }).from(shopOrders).where(where),
    ]);
    return { rows: await this.withItems(rows), total };
  }

  /** Orders counted by payment status, with the money received. */
  async summary(): Promise<PaymentSummary> {
    const rows = await this.db
      .select({ status: shopOrders.status, count: count(), amount: sum(shopOrders.amount) })
      .from(shopOrders)
      .groupBy(shopOrders.status);
    return toPaymentSummary(rows);
  }

  /** Paid orders counted by where their delivery has got to. */
  async deliveryCounts(): Promise<Record<string, number>> {
    const rows = await this.db
      .select({ deliveryStatus: shopOrders.deliveryStatus, n: count() })
      .from(shopOrders)
      .where(eq(shopOrders.status, "paid"))
      .groupBy(shopOrders.deliveryStatus);
    return Object.fromEntries(rows.map((row) => [row.deliveryStatus, row.n]));
  }

  /** Stores the order and its items together: both are saved, or neither. */
  async create(data: NewShopOrder, items: Omit<NewShopOrderItem, "shopOrderId">[]): Promise<number> {
    return this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(shopOrders)
        .values({ ...data, email: data.email.toLowerCase().trim() })
        .returning({ id: shopOrders.id });
      await tx.insert(shopOrderItems).values(items.map((item, i) => ({ ...item, shopOrderId: created.id, sortOrder: i })));
      return created.id;
    });
  }

  /**
   * Records a payment result on an order not yet paid. Returns false when it is already paid, so the
   * redirect and the payment check settling the same order cannot both act on it.
   */
  async updateUnlessPaid(id: number, data: Partial<NewShopOrder>): Promise<boolean> {
    const results = await this.db
      .update(shopOrders)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(shopOrders.id, id), ne(shopOrders.status, "paid")))
      .returning({ id: shopOrders.id });
    return results.length > 0;
  }

  /** Moves a paid order's delivery along. Returns false when the order is not paid, or is cancelled. */
  async updateDelivery(id: number, data: Pick<NewShopOrder, "deliveryStatus" | "deliveryNote" | "shippedAt" | "deliveredAt">): Promise<boolean> {
    const results = await this.db
      .update(shopOrders)
      .set({ ...data, updatedAt: new Date() })
      // A cancelled order's delivery never moves again.
      .where(and(eq(shopOrders.id, id), eq(shopOrders.status, "paid"), ne(shopOrders.deliveryStatus, "cancelled")))
      .returning({ id: shopOrders.id });
    return results.length > 0;
  }

  /**
   * Changes a paid order that is not cancelled yet (the cancellation itself). Returns false when the
   * order is not paid, or another admin cancelled it a moment ago.
   */
  async cancelIfOpen(id: number, data: Pick<NewShopOrder, "cancelledAt" | "cancelReason">): Promise<boolean> {
    const results = await this.db
      .update(shopOrders)
      .set({ ...data, deliveryStatus: "cancelled", updatedAt: new Date() })
      .where(and(eq(shopOrders.id, id), eq(shopOrders.status, "paid"), ne(shopOrders.deliveryStatus, "cancelled"), ne(shopOrders.deliveryStatus, "delivered")))
      .returning({ id: shopOrders.id });
    return results.length > 0;
  }

  /**
   * Claims a paid order for refunding (refund_status "processing"), only if it has no refund yet.
   * Returns false when another admin is refunding it, or it is already refunded: so the gateway is
   * never asked to refund the same order twice.
   */
  async claimRefund(id: number): Promise<boolean> {
    const results = await this.db
      .update(shopOrders)
      .set({ refundStatus: "processing", updatedAt: new Date() })
      .where(and(eq(shopOrders.id, id), eq(shopOrders.status, "paid"), isNull(shopOrders.refundStatus)))
      .returning({ id: shopOrders.id });
    return results.length > 0;
  }

  /** Records a refund on the order claimed for it. */
  async completeRefund(
    id: number,
    data: Pick<NewShopOrder, "refundAmount" | "refundMethod" | "refundReference" | "refundedAt" | "refundedBy" | "refundResponse">
  ): Promise<void> {
    await this.db
      .update(shopOrders)
      .set({ ...data, refundStatus: "refunded", updatedAt: new Date() })
      .where(and(eq(shopOrders.id, id), eq(shopOrders.refundStatus, "processing")));
  }

  /** Gives up a refund claim when CCAvenue refused it, so it can be tried again. */
  async releaseRefund(id: number): Promise<void> {
    await this.db
      .update(shopOrders)
      .set({ refundStatus: null, updatedAt: new Date() })
      .where(and(eq(shopOrders.id, id), eq(shopOrders.refundStatus, "processing")));
  }

  /**
   * Orders the payment check looks at: every pending one, unpaid ones created since `since.unpaid`
   * (CCAvenue can still turn them paid), and ones paid since `since.paid` whose confirmation email
   * never went.
   */
  async findUnsettled(since: { unpaid: Date; paid: Date }, limit: number): Promise<ShopOrderWithItems[]> {
    const rows = await this.db
      .select()
      .from(shopOrders)
      .where(
        or(
          eq(shopOrders.status, "pending"),
          and(ne(shopOrders.status, "paid"), ne(shopOrders.status, "rejected"), gte(shopOrders.createdAt, since.unpaid)),
          and(eq(shopOrders.status, "paid"), gte(shopOrders.paidAt, since.paid), isNull(shopOrders.confirmationEmailSentAt))
        )
      )
      .orderBy(desc(shopOrders.createdAt))
      .limit(limit);
    return this.withItems(rows);
  }

  /**
   * Marks the confirmation email as sent, only if it was not already. Returns false when another
   * request got there first, so CCAvenue posting the same result twice sends one email.
   */
  async claimConfirmationEmail(id: number): Promise<boolean> {
    const results = await this.db
      .update(shopOrders)
      .set({ confirmationEmailSentAt: new Date() })
      .where(and(eq(shopOrders.id, id), isNull(shopOrders.confirmationEmailSentAt)))
      .returning({ id: shopOrders.id });
    return results.length > 0;
  }

  /** Undoes claimConfirmationEmail when the email could not be sent, so a later run can retry it. */
  async releaseConfirmationEmail(id: number): Promise<void> {
    await this.db.update(shopOrders).set({ confirmationEmailSentAt: null }).where(eq(shopOrders.id, id));
  }
}
