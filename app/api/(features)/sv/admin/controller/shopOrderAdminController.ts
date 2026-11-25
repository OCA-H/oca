import "server-only";
import { BaseController } from "@/app/api/core/baseController";
import { HttpError } from "@/app/api/core/httpError";
import { shopOrderRepository, shopOrderService } from "@/app/api/(features)/sv/shop/controller/shopController";
import type { ShopOrderWithItems } from "@/app/api/(features)/sv/shop/schema/shopOrderSchema";
import { readManualReference, readRejectReason } from "@/app/api/core/paymentReconciliation";
import { readPageRequest } from "@/app/api/core/pagination";
import { withStaffAuth } from "../../oca-admin/middleware/staffAuth";

type OrderContext = { params: Promise<{ orderId: string }> };

/** A shop order as the admin console lists it: who, what, where to, and its payment and delivery. Leaves out the raw gateway response. */
const toAdminShopOrder = (order: ShopOrderWithItems) => ({
  id: order.id,
  orderId: order.orderId,
  fullName: order.fullName,
  email: order.email,
  mobile: order.mobile,
  address: [order.addressLine1, order.addressLine2, `${order.city}, ${order.state} ${order.pincode}`].filter(Boolean).join(", "),
  /** The address as it goes on the parcel, one line each. */
  addressLines: [order.addressLine1, order.addressLine2, `${order.city}, ${order.state} ${order.pincode}`].filter(Boolean) as string[],
  items: order.items.map((item) => ({
    slug: item.productSlug,
    name: item.productName,
    size: item.size,
    unit: item.unit,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    lineTotal: item.lineTotal,
  })),
  itemCount: order.itemCount,
  itemTotal: order.itemTotal,
  deliveryCharge: order.deliveryCharge,
  amount: order.amount,
  currency: order.currency,
  status: order.status,
  paymentMode: order.paymentMode,
  trackingId: order.trackingId,
  gatewayMessage: order.gatewayMessage,
  paidAt: order.paidAt?.toISOString() ?? null,
  emailSent: Boolean(order.confirmationEmailSentAt),
  deliveryStatus: order.deliveryStatus,
  deliveryNote: order.deliveryNote,
  shippedAt: order.shippedAt?.toISOString() ?? null,
  deliveredAt: order.deliveredAt?.toISOString() ?? null,
  cancelledAt: order.cancelledAt?.toISOString() ?? null,
  cancelReason: order.cancelReason,
  refundStatus: order.refundStatus,
  refundAmount: order.refundAmount,
  refundMethod: order.refundMethod,
  refundReference: order.refundReference,
  refundedAt: order.refundedAt?.toISOString() ?? null,
  refundedBy: order.refundedBy,
  /** Whether the payment can be refunded through CCAvenue (it has a CCAvenue reference). */
  canRefundOnline: /^\d{6,}$/.test(order.trackingId?.trim() ?? ""),
  createdAt: order.createdAt.toISOString(),
});

const DELIVERY_DONE: Record<string, string> = {
  cancelled: "cancelled",
  processing: "moved back to processing",
  shipped: "marked shipped",
  delivered: "marked delivered",
};

// Signed in and checked against the database on every call; open to super admins and sub admins,
// who work orders from the OCA admin console (withStaffAuth), as with every other payment.
export class ShopOrderAdminController extends BaseController {
  /** GET /api/sv/admin/shop-orders?status=paid&q=raj&page=2: one page of shop orders, newest first, with totals. */
  listOrders = withStaffAuth((request) =>
    this.handle(async () => {
      const page = readPageRequest(request);
      const [{ rows, total }, summary, delivery] = await Promise.all([
        shopOrderRepository.findPage(page),
        shopOrderRepository.summary(),
        shopOrderRepository.deliveryCounts(),
      ]);
      return this.ok({
        data: rows.map(toAdminShopOrder),
        page: page.page,
        pageSize: page.pageSize,
        total,
        summary: { ...summary, toShip: delivery.processing ?? 0, shipped: delivery.shipped ?? 0, delivered: delivery.delivered ?? 0 },
      });
    })
  );

  /** GET /api/sv/admin/shop-orders/{orderId}: one order, for its page in the admin console. */
  getOrder = withStaffAuth<OrderContext>((_request, _admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const order = await shopOrderRepository.findByOrderId(decodeURIComponent(orderId).trim());
      if (!order) throw HttpError.notFound("We could not find this order.");
      return this.ok({ data: toAdminShopOrder(order) });
    })
  );

  /** POST /api/sv/admin/shop-orders/{orderId}/confirm { reference }: marks an unpaid order paid and sends the confirmation. */
  confirmOrder = withStaffAuth<OrderContext>((request, admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const reference = readManualReference(await this.readJson(request));
      const applied = await shopOrderService.confirmManually(orderId, reference, { id: admin.id, name: admin.fullName }, this.baseUrl(request));
      // Read again: the confirmation email is recorded after the payment.
      const confirmed = (await shopOrderRepository.findByOrderId(applied.orderId)) ?? applied;
      const message = confirmed.confirmationEmailSentAt
        ? `Payment confirmed. The order confirmation has been sent to ${confirmed.email}.`
        : `Payment confirmed, but the order confirmation to ${confirmed.email} did not go. It is retried automatically.`;
      return this.ok({ message, data: toAdminShopOrder(confirmed) });
    })
  );

  /** POST /api/sv/admin/shop-orders/{orderId}/resend-email: emails a paid order's confirmation again. */
  resendEmail = withStaffAuth<OrderContext>((request, _admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const order = await shopOrderService.resendConfirmation(orderId, this.baseUrl(request));
      return this.ok({ message: `The order confirmation has been sent again to ${order.email}.`, data: toAdminShopOrder(order) });
    })
  );

  /** POST /api/sv/admin/shop-orders/{orderId}/reject { reason? }: closes an unpaid order. */
  rejectOrder = withStaffAuth<OrderContext>((request, admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const reason = readRejectReason(await this.readJson(request));
      const order = await shopOrderService.reject(orderId, reason, { id: admin.id, name: admin.fullName });
      return this.ok({ message: `The order ${order.orderId} has been rejected.`, data: toAdminShopOrder(order) });
    })
  );

  /**
   * POST /api/sv/admin/shop-orders/{orderId}/cancel { reason, refund: "ccavenue" | "manual" | "none", reference? }:
   * cancels a paid order that is not delivered, refunding it first when asked.
   */
  cancelOrder = withStaffAuth<OrderContext>((request, admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const order = await shopOrderService.cancel(orderId, await this.readJson(request), { id: admin.id, name: admin.fullName }, this.baseUrl(request));
      const refunded = order.refundStatus === "refunded" ? ` ₹${order.refundAmount?.toLocaleString("en-IN")} refunded.` : "";
      return this.ok({ message: `Order ${order.orderId} cancelled.${refunded} ${order.fullName} has been emailed.`, data: toAdminShopOrder(order) });
    })
  );

  /** POST /api/sv/admin/shop-orders/{orderId}/refund { method: "ccavenue" | "manual", reference? }: refunds a paid order in full, once. */
  refundOrder = withStaffAuth<OrderContext>((request, admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const order = await shopOrderService.refund(orderId, await this.readJson(request), { id: admin.id, name: admin.fullName }, this.baseUrl(request));
      return this.ok({
        message: `₹${order.refundAmount?.toLocaleString("en-IN")} refunded for ${order.orderId}${order.refundMethod === "ccavenue" ? " through CCAvenue" : ""}. ${order.fullName} has been emailed.`,
        data: toAdminShopOrder(order),
      });
    })
  );

  /** POST /api/sv/admin/shop-orders/{orderId}/delivery { deliveryStatus, deliveryNote? }: moves a paid order's delivery along. */
  updateDelivery = withStaffAuth<OrderContext>((request, _admin, _session, context) =>
    this.handle(async () => {
      const { orderId } = await context.params;
      const order = await shopOrderService.updateDelivery(orderId, await this.readJson(request));
      return this.ok({ message: `Order ${order.orderId} ${DELIVERY_DONE[order.deliveryStatus] ?? "updated"}.`, data: toAdminShopOrder(order) });
    })
  );
}

export const shopOrderAdminController = new ShopOrderAdminController();
