import "server-only";
import crypto from "node:crypto";
import { HttpError, type FieldErrors } from "@/app/api/core/httpError";
import { CcAvenue, type CcAvenueCheckout, type GatewayResult } from "@/app/api/core/ccavenue";
import { acceptsResult, emailFailed, manualPayment, REJECTED, rejectionNote, settle } from "@/app/api/core/paymentReconciliation";
import { Mailer } from "@/app/api/core/mailer";
import { getContactDetails, getRegistrationCcEmails } from "@/app/api/(features)/(pview)/site/services/siteContentService";
import type { SessionData } from "@/app/api/core/session";
import { UserRepository } from "@/app/api/(features)/(pview)/auth/repository/userRepository";
import {
  INDIAN_STATES,
  SHOP_SETTINGS,
  SHOP_SIZES,
  hasSizes,
} from "../catalog/shopCatalog";
import { ShopOrderRepository } from "../repository/shopOrderRepository";
import { ShopProductRepository } from "../repository/shopProductRepository";
import { toShopProduct } from "./shopProductService";
import {
  SHOP_DELIVERY_STATUSES,
  type NewShopOrderItem,
  type ShopDeliveryStatus,
  type ShopOrderWithItems,
  type ShopPaymentStatus,
} from "../schema/shopOrderSchema";
import { shopOrderConfirmationEmail } from "./shopOrderConfirmationEmail";
import { shopOrderUpdateEmail } from "./shopOrderUpdateEmail";

/** Where a member sees one order; the payment response and the email both link here. */
export const shopOrderPath = (orderId: string) => `/sv/shop/orders/${encodeURIComponent(orderId)}`;

/** Orders per page in a member's order history. */
export const ORDER_HISTORY_PAGE_SIZE = 10;

/** CCAvenue allows up to 30 alphanumeric characters. */
const newOrderId = () => `OCAS${Date.now().toString(36)}${crypto.randomBytes(5).toString("hex")}`.toUpperCase();

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** "+91 98100-12345" → "9810012345": an Indian mobile, as the delivery partner dials it. */
const normaliseMobile = (value: string) => value.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");

/** One line of what is being bought, priced from the catalogue. */
type PricedLine = Omit<NewShopOrderItem, "shopOrderId">;

/**
 * Checks the lines the browser sent (slug, size, quantity) against the products in the database
 * (read fresh, not cached, so a price changed a moment ago is the price charged) and prices them.
 * The browser never sends a price: everything charged is worked out here.
 */
async function priceLines(payload: unknown, products: ShopProductRepository): Promise<PricedLine[]> {
  if (!Array.isArray(payload) || payload.length === 0) throw HttpError.badRequest("Your cart is empty.");
  if (payload.length > SHOP_SETTINGS.maxLines) throw HttpError.badRequest(`Please order at most ${SHOP_SETTINGS.maxLines} different items at once.`);

  const merged = new Map<string, PricedLine>();
  for (const raw of payload) {
    const line = (raw ?? {}) as Record<string, unknown>;
    const row = await products.findActiveBySlug(text(line.slug, 60));
    const product = row ? toShopProduct(row) : null;
    if (!product) throw HttpError.badRequest("One of the items is no longer in the shop. Please check your cart.");
    if (product.soldOut) throw HttpError.conflict(`${product.name} has just sold out. Please remove it from your cart.`);

    const size = text(line.size, 10).toUpperCase();
    if (hasSizes(product) && !(SHOP_SIZES as readonly string[]).includes(size)) {
      throw HttpError.badRequest(`Please choose a size for ${product.name}.`);
    }
    const qty = Number(line.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > SHOP_SETTINGS.maxQty) {
      throw HttpError.badRequest(`Choose between 1 and ${SHOP_SETTINGS.maxQty} of ${product.name}.`);
    }

    // The same product and size twice is one line.
    const key = `${product.slug}|${hasSizes(product) ? size : ""}`;
    const existing = merged.get(key);
    const quantity = Math.min(SHOP_SETTINGS.maxQty, (existing?.quantity ?? 0) + qty);
    merged.set(key, {
      productSlug: product.slug,
      productName: product.name,
      size: hasSizes(product) ? size : null,
      unit: hasSizes(product) ? null : product.unit ?? null,
      unitPrice: product.price,
      quantity,
      lineTotal: product.price * quantity,
    });
  }
  return [...merged.values()];
}

export interface ShopDeliveryDetails {
  fullName: string;
  mobile: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
}

/** Checks the delivery details form, the same rules the page shows. */
function readDelivery(payload: unknown): ShopDeliveryDetails {
  const body = (payload ?? {}) as Record<string, unknown>;
  const fields: FieldErrors = {};
  const fullName = text(body.name, 160);
  const mobile = normaliseMobile(text(body.mobile, 20));
  const addressLine1 = text(body.a1, 200);
  const addressLine2 = text(body.a2, 200) || null;
  const city = text(body.city, 100);
  const state = text(body.state, 100);
  const pincode = text(body.pin, 10);

  if (fullName.length < 2) fields.name = "Please enter your full name.";
  if (!/^[6-9]\d{9}$/.test(mobile)) fields.mobile = "Please enter a 10-digit mobile number.";
  if (addressLine1.length < 3) fields.a1 = "Please enter the house or flat number and street.";
  if (city.length < 2) fields.city = "Please enter your city.";
  if (!(INDIAN_STATES as readonly string[]).includes(state)) fields.state = "Please choose your state.";
  if (!/^[1-9]\d{5}$/.test(pincode)) fields.pin = "Please enter a 6-digit PIN code.";
  if (Object.keys(fields).length > 0) throw HttpError.badRequest("Some delivery details need fixing.", fields);

  return { fullName, mobile, addressLine1, addressLine2, city, state, pincode };
}

export type { ShopDeliveryStatus, ShopPaymentStatus } from "../schema/shopOrderSchema";

/** One line of an order, as bought. */
export interface MemberShopOrderItem {
  slug: string;
  name: string;
  size: string | null;
  unit: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

/** An order as the member's order pages show it (no gateway internals). */
export interface MemberShopOrder {
  orderId: string;
  status: ShopPaymentStatus;
  deliveryStatus: ShopDeliveryStatus;
  deliveryNote: string | null;
  items: MemberShopOrderItem[];
  itemCount: number;
  itemTotal: number;
  deliveryCharge: number;
  amount: number;
  fullName: string;
  email: string;
  mobile: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  paymentMode: string | null;
  trackingId: string | null;
  /** Why an unpaid order did not go through, as CCAvenue put it (null for one an admin closed). */
  message: string | null;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  /** Why the Secretariat cancelled it, as the member was told. */
  cancelReason: string | null;
  /** The refund, once made. */
  refund: { amount: number; method: string | null; reference: string | null; at: string | null } | null;
}

/** An order as the member's order pages show it: no gateway internals, dates as ISO strings. */
export function toMemberShopOrder(order: ShopOrderWithItems): MemberShopOrder {
  const unpaidNote = order.status !== "paid" && order.gatewayMessage && order.gatewayMessage !== "null" ? order.gatewayMessage : null;
  return {
    orderId: order.orderId,
    status: order.status as ShopPaymentStatus,
    deliveryStatus: order.deliveryStatus as ShopDeliveryStatus,
    deliveryNote: order.deliveryNote,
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
    fullName: order.fullName,
    email: order.email,
    mobile: order.mobile,
    addressLine1: order.addressLine1,
    addressLine2: order.addressLine2,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    paymentMode: order.paymentMode && order.paymentMode !== "null" ? order.paymentMode : null,
    trackingId: order.trackingId && order.trackingId !== "null" ? order.trackingId : null,
    // A rejected order's note names the admin: members are told it was closed, not by whom.
    message: order.status === "rejected" ? null : unpaidNote,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    shippedAt: order.shippedAt?.toISOString() ?? null,
    deliveredAt: order.deliveredAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    cancelReason: order.cancelReason,
    refund:
      order.refundStatus === "refunded" && order.refundAmount
        ? { amount: order.refundAmount, method: order.refundMethod, reference: order.refundReference, at: order.refundedAt?.toISOString() ?? null }
        : null,
  };
}

interface RefundInput {
  method: "ccavenue" | "manual";
  /** For a manual refund: the bank or UPI reference of the money sent back. */
  reference: string;
}

/** The reason a member is told their order was cancelled: required, 3 to 255 characters. */
function readReason(value: unknown): string {
  const reason = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (reason.length < 3) throw HttpError.badRequest("Give a reason for cancelling.", { reason: "The member is told why: write a short reason." });
  if (reason.length > 255) throw HttpError.badRequest("Please shorten the reason.", { reason: "Keep the reason under 255 characters." });
  return reason;
}

/** A refund's method, and for a manual one its reference (4 to 60 letters, digits, - or /). */
function readRefundInput(method: "ccavenue" | "manual", body: Record<string, unknown>): RefundInput {
  if (method === "ccavenue") return { method, reference: "" };
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (!/^[A-Za-z0-9][A-Za-z0-9\-/ ]{3,59}$/.test(reference)) {
    throw HttpError.badRequest("Enter the reference of the refund.", { reference: "The bank, UPI or CCAvenue reference of the money sent back (4 to 60 characters)." });
  }
  return { method, reference };
}

export interface ShopCheckout extends CcAvenueCheckout {
  orderId: string;
}

export class ShopOrderService {
  constructor(
    private readonly repository: ShopOrderRepository,
    private readonly users: UserRepository,
    private readonly products: ShopProductRepository = new ShopProductRepository()
  ) {}

  /**
   * Prices the lines from the catalogue, stores the order as pending against the signed-in member
   * with the delivery details given, and returns the encrypted CCAvenue request.
   */
  async checkout(session: SessionData, body: Record<string, unknown>, baseUrl: string): Promise<ShopCheckout> {
    const user = await this.users.findById(session.user.id);
    if (!user || user.status !== "active") throw HttpError.unauthorized("Please sign in again to place your order.");
    if (!user.email) throw HttpError.badRequest("Please add your email address in My Account first, so we can send your order confirmation.");

    const delivery = readDelivery(body.delivery);
    const lines = await priceLines(body.lines, this.products);
    const itemTotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
    const deliveryCharge = SHOP_SETTINGS.deliveryCharge;
    const amount = itemTotal + deliveryCharge;
    const orderId = newOrderId();

    await this.repository.create(
      {
        orderId,
        userId: user.id,
        source: body.source === "direct" ? "direct" : "cart",
        itemTotal,
        deliveryCharge,
        amount,
        currency: "INR",
        itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
        // Always the member's account email: the confirmation goes to the member who paid.
        email: user.email.toLowerCase(),
        ...delivery,
      },
      lines
    );

    const responseUrl = `${baseUrl}/api/sv/shop/payment/response`;
    const checkout = CcAvenue.buildCheckout({
      order_id: orderId,
      amount: amount.toFixed(2),
      redirect_url: responseUrl,
      cancel_url: responseUrl,
      billing_name: delivery.fullName,
      billing_address: [delivery.addressLine1, delivery.addressLine2].filter(Boolean).join(", "),
      billing_city: delivery.city,
      billing_state: delivery.state,
      billing_zip: delivery.pincode,
      billing_country: "India",
      billing_tel: delivery.mobile,
      billing_email: user.email,
      delivery_name: delivery.fullName,
      delivery_address: [delivery.addressLine1, delivery.addressLine2].filter(Boolean).join(", "),
      delivery_city: delivery.city,
      delivery_state: delivery.state,
      delivery_zip: delivery.pincode,
      delivery_country: "India",
      delivery_tel: delivery.mobile,
      merchant_param1: "OCA Shop",
      merchant_param2: `${lines.length} item${lines.length > 1 ? "s" : ""}`,
      merchant_param3: user.memberId,
    });
    return { ...checkout, orderId };
  }

  /** Applies the result CCAvenue posts back to redirect_url. */
  async handleGatewayResponse(encResp: string, baseUrl: string): Promise<ShopOrderWithItems> {
    return this.applyResult(CcAvenue.parseResult(encResp), baseUrl);
  }

  /**
   * Settles an order from CCAvenue's Order Status API, for a member whose browser never came back
   * from the gateway, and resends a paid one's confirmation if its email failed.
   */
  async reconcile(order: ShopOrderWithItems, baseUrl: string): Promise<ShopOrderWithItems> {
    if (order.status === "paid") {
      await this.sendConfirmation(order, baseUrl);
      return order;
    }
    const result = settle(order, await CcAvenue.fetchStatus(order.orderId));
    return result ? this.applyResult(result, baseUrl) : order;
  }

  /** Orders for the payment check (see ShopOrderRepository.findUnsettled). */
  findUnsettled(since: { unpaid: Date; paid: Date }, limit: number): Promise<ShopOrderWithItems[]> {
    return this.repository.findUnsettled(since, limit);
  }

  /* ------------------------------ the member ------------------------------ */

  /** One page of a member's order history, newest first. */
  async listForUser(userId: number, page: number) {
    const safePage = Number.isInteger(page) && page > 0 ? page : 1;
    const { rows, total } = await this.repository.findForUser(userId, ORDER_HISTORY_PAGE_SIZE, (safePage - 1) * ORDER_HISTORY_PAGE_SIZE);
    return { orders: rows, total, page: safePage, pageSize: ORDER_HISTORY_PAGE_SIZE };
  }

  /**
   * One of the member's own orders, or null (someone else's reads as not found). A pending order is
   * checked with CCAvenue first, so a member who paid in their UPI app and closed the tab still sees
   * the right result.
   */
  async getForUser(userId: number, orderId: string, baseUrl: string): Promise<ShopOrderWithItems | null> {
    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order || order.userId !== userId) return null;
    if (order.status !== "pending") return order;
    try {
      return await this.reconcile(order, baseUrl);
    } catch (error) {
      console.error(`Shop order ${order.orderId}: status check failed:`, error);
      return order;
    }
  }

  /* ------------------------------ the admins ------------------------------ */

  /**
   * Marks an unpaid order paid on an admin's word, after they found the payment in the CCAvenue
   * dashboard. Goes through the same steps as a payment from CCAvenue, so the member gets the same email.
   */
  async confirmManually(orderId: string, reference: string, confirmedBy: { id: number; name: string }, baseUrl: string): Promise<ShopOrderWithItems> {
    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order) throw HttpError.notFound("We could not find this order.");
    if (order.status === "paid") throw HttpError.conflict("This order is already paid.");
    return this.applyResult(manualPayment(order, reference, confirmedBy), baseUrl);
  }

  /** Emails a paid order's confirmation again, on an admin's request. A failure is thrown, so the admin sees why. */
  async resendConfirmation(orderId: string, baseUrl: string): Promise<ShopOrderWithItems> {
    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order) throw HttpError.notFound("We could not find this order.");
    if (order.status !== "paid") throw HttpError.conflict("Only a paid order has a confirmation to send.");
    const claimed = !order.confirmationEmailSentAt;
    if (claimed && !(await this.repository.claimConfirmationEmail(order.id))) {
      throw HttpError.conflict("The confirmation is being sent right now. Refresh the list in a minute.");
    }
    try {
      await this.deliverConfirmation(order, baseUrl);
    } catch (error) {
      console.error(`Shop order ${order.orderId}: resending the confirmation to ${order.email} failed:`, error);
      if (claimed) await this.repository.releaseConfirmationEmail(order.id).catch(() => {});
      throw emailFailed(order.email, error);
    }
    return (await this.repository.findByOrderId(order.orderId)) ?? order;
  }

  /** Closes an unpaid order on an admin's word (a duplicate or a test). */
  async reject(orderId: string, reason: string, rejectedBy: { id: number; name: string }): Promise<ShopOrderWithItems> {
    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order) throw HttpError.notFound("We could not find this order.");
    if (order.status === "paid") throw HttpError.conflict("This order is paid, so it cannot be rejected.");
    if (order.status === REJECTED) throw HttpError.conflict("This order is already rejected.");
    const changed = await this.repository.updateUnlessPaid(order.id, { status: REJECTED, gatewayMessage: rejectionNote(reason, rejectedBy) });
    if (!changed) throw HttpError.conflict("This order was paid a moment ago, so it was not rejected.");
    console.info(`Shop order ${order.orderId} rejected by admin ${rejectedBy.id}.`);
    return (await this.repository.findByOrderId(order.orderId)) ?? order;
  }

  /**
   * Moves a paid order's delivery to "processing", "shipped" or "delivered", with an optional note
   * (the courier and tracking number). The member sees it in their order history.
   */
  async updateDelivery(orderId: string, body: Record<string, unknown>): Promise<ShopOrderWithItems> {
    const status = body.deliveryStatus;
    if (typeof status !== "string" || !(SHOP_DELIVERY_STATUSES as readonly string[]).includes(status)) {
      throw HttpError.badRequest("Choose where this order's delivery has got to.", { deliveryStatus: "Choose processing, shipped or delivered." });
    }
    const note = typeof body.deliveryNote === "string" ? body.deliveryNote.trim().replace(/\s+/g, " ") : "";
    if (note.length > 255) throw HttpError.badRequest("Please shorten the note.", { deliveryNote: "Keep the note under 255 characters." });

    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order) throw HttpError.notFound("We could not find this order.");
    if (order.status !== "paid") throw HttpError.conflict("Only a paid order can be shipped.");
    if (order.deliveryStatus === "cancelled") throw HttpError.conflict("This order is cancelled, so its delivery cannot change.");

    const now = new Date();
    const next = status as ShopDeliveryStatus;
    const changed = await this.repository.updateDelivery(order.id, {
      deliveryStatus: next,
      deliveryNote: note || null,
      // Each step keeps the time it was first reached; going back a step clears the later ones.
      shippedAt: next === "processing" ? null : order.shippedAt ?? now,
      deliveredAt: next === "delivered" ? order.deliveredAt ?? now : null,
    });
    if (!changed) throw HttpError.conflict("This order is no longer paid, so its delivery was not changed.");
    return (await this.repository.findByOrderId(order.orderId)) ?? order;
  }

  /**
   * Cancels a paid order that has not been delivered, with the reason the member is told. With
   * `refund` ("ccavenue" or "manual"), the payment is refunded first: if the refund fails, nothing
   * changes. The member is emailed either way.
   */
  async cancel(orderId: string, body: Record<string, unknown>, by: { id: number; name: string }, baseUrl: string): Promise<ShopOrderWithItems> {
    const reason = readReason(body.reason);
    const refund = body.refund === "ccavenue" || body.refund === "manual" ? body.refund : body.refund === "none" ? null : undefined;
    if (refund === undefined) throw HttpError.badRequest("Choose whether to refund the payment.", { refund: "Choose how the payment is refunded, or that it is not." });

    const order = await this.requireCancellable(orderId);
    if (refund) await this.refundOrder(order, readRefundInput(refund, body), by);

    const changed = await this.repository.cancelIfOpen(order.id, { cancelledAt: new Date(), cancelReason: reason });
    if (!changed) throw HttpError.conflict("This order changed a moment ago (delivered or cancelled by someone else). Reload it and check.");
    console.info(`Shop order ${order.orderId} cancelled by admin ${by.id}${refund ? `, refunded (${refund})` : ""}.`);

    const updated = (await this.repository.findByOrderId(order.orderId)) ?? order;
    await this.notify(updated, "cancelled", baseUrl);
    return updated;
  }

  /**
   * Refunds a paid order in full: through CCAvenue (the money goes back to the card, UPI or bank it
   * came from) or recorded as refunded another way, with its reference. Allowed once per order, at
   * any delivery step (a delivered order may be returned). The member is emailed.
   */
  async refund(orderId: string, body: Record<string, unknown>, by: { id: number; name: string }, baseUrl: string): Promise<ShopOrderWithItems> {
    const method = body.method === "ccavenue" || body.method === "manual" ? body.method : null;
    if (!method) throw HttpError.badRequest("Choose how the payment is refunded.", { method: "Choose CCAvenue or another way." });
    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order) throw HttpError.notFound("We could not find this order.");
    await this.refundOrder(order, readRefundInput(method, body), by);
    const updated = (await this.repository.findByOrderId(order.orderId)) ?? order;
    await this.notify(updated, "refunded", baseUrl);
    return updated;
  }

  /** The checks a cancellation needs; returns the order. */
  private async requireCancellable(orderId: string): Promise<ShopOrderWithItems> {
    const order = await this.repository.findByOrderId(orderId.trim());
    if (!order) throw HttpError.notFound("We could not find this order.");
    if (order.status !== "paid") throw HttpError.conflict("Only a paid order can be cancelled. An unpaid one can be rejected instead.");
    if (order.deliveryStatus === "cancelled") throw HttpError.conflict("This order is already cancelled.");
    if (order.deliveryStatus === "delivered") throw HttpError.conflict("This order has been delivered, so it cannot be cancelled. Refund it instead if it was returned.");
    return order;
  }

  /**
   * Refunds the full amount paid, once. The order is claimed first, so two admins (or two clicks)
   * can never refund it twice; a refusal from CCAvenue releases the claim and changes nothing.
   */
  private async refundOrder(order: ShopOrderWithItems, input: RefundInput, by: { id: number; name: string }): Promise<void> {
    if (order.status !== "paid") throw HttpError.conflict("Only a paid order can be refunded.");
    if (order.refundStatus === "refunded") throw HttpError.conflict("This order has already been refunded.");
    if (order.refundStatus === "processing") throw HttpError.conflict("A refund for this order is being processed right now. Reload it in a minute.");
    const ccavenueRef = order.trackingId && order.trackingId !== "null" ? order.trackingId.trim() : "";
    if (input.method === "ccavenue" && !/^\d{6,}$/.test(ccavenueRef)) {
      throw HttpError.badRequest(
        "This payment has no CCAvenue reference to refund against. Refund it from the CCAvenue dashboard, then record it here as refunded another way."
      );
    }

    if (!(await this.repository.claimRefund(order.id))) {
      throw HttpError.conflict("This order was refunded, or is being refunded, by someone else a moment ago. Reload it and check.");
    }
    try {
      let reference = input.reference;
      let response: Record<string, string> = { recorded_by: by.name, method: "manual" };
      if (input.method === "ccavenue") {
        reference = `RF${Date.now().toString(36)}${crypto.randomBytes(3).toString("hex")}`.toUpperCase();
        response = (await CcAvenue.refund(ccavenueRef, order.amount, reference)).raw;
      }
      await this.repository.completeRefund(order.id, {
        refundAmount: order.amount,
        refundMethod: input.method,
        refundReference: reference,
        refundedAt: new Date(),
        refundedBy: by.name.slice(0, 160),
        refundResponse: response,
      });
      console.info(`Shop order ${order.orderId}: ₹${order.amount} refunded (${input.method}, ${reference}) by admin ${by.id}.`);
    } catch (error) {
      await this.repository.releaseRefund(order.id).catch(() => {});
      throw error;
    }
  }

  /** Emails the member that their order was cancelled or refunded. A failure is logged: the change is already saved. */
  private async notify(order: ShopOrderWithItems, kind: "cancelled" | "refunded", baseUrl: string): Promise<void> {
    try {
      const contact = await getContactDetails();
      await Mailer.send(shopOrderUpdateEmail({ order, kind, orderUrl: `${baseUrl}${shopOrderPath(order.orderId)}`, baseUrl, contact }));
    } catch (error) {
      console.error(`Shop order ${order.orderId}: ${kind} email to ${order.email} failed:`, error);
    }
  }

  /* ------------------------------ payments ------------------------------ */

  /**
   * Applies a payment result, from the redirect or the Order Status API. Safe to call more than once
   * for the same order, from both at the same moment: a paid order is never changed again, and the
   * confirmation email goes out once.
   */
  private async applyResult(result: GatewayResult, baseUrl: string): Promise<ShopOrderWithItems> {
    const order = result.orderId ? await this.repository.findByOrderId(result.orderId) : null;
    if (!order) throw HttpError.notFound("We could not find this order.");
    if (order.status === "paid") {
      await this.sendConfirmation(order, baseUrl);
      return order;
    }
    if (!acceptsResult(order, result)) return order;
    if (order.status === REJECTED) console.error(`Shop order ${order.orderId} was rejected, but CCAvenue reports a payment for it.`);

    let status = result.outcome;
    let message = result.message;
    if (status === "paid" && result.amount !== order.amount) {
      console.error(`Shop order ${order.orderId}: paid ${result.amount}, expected ${order.amount}.`);
      status = "failed";
      message = "The amount paid did not match the order.";
    }

    const changed = await this.repository.updateUnlessPaid(order.id, {
      status,
      trackingId: result.trackingId,
      bankRefNo: result.bankRefNo,
      paymentMode: result.paymentMode,
      gatewayStatus: result.gatewayStatus?.slice(0, 30) ?? null,
      gatewayMessage: message?.slice(0, 255) ?? null,
      gatewayResponse: result.raw,
      ...(status === "paid" && { paidAt: new Date(), deliveryStatus: "processing" }),
    });
    const updated = await this.repository.findByOrderId(order.orderId);
    if (!updated) throw HttpError.notFound("We could not find this order.");

    if (changed && status === "paid") await this.sendConfirmation(updated, baseUrl);
    return updated;
  }

  /**
   * Emails the member their order confirmation, copying the addresses set under Email settings in
   * the admin panel. A failure is logged, not thrown: the payment is already recorded, and the
   * payment check retries it.
   */
  private async sendConfirmation(order: ShopOrderWithItems, baseUrl: string): Promise<void> {
    if (order.confirmationEmailSentAt) return;
    if (!(await this.repository.claimConfirmationEmail(order.id))) return;
    try {
      await this.deliverConfirmation(order, baseUrl);
    } catch (error) {
      console.error(`Shop order ${order.orderId}: confirmation email to ${order.email} failed:`, error);
      await this.repository.releaseConfirmationEmail(order.id).catch(() => {});
    }
  }

  /** Builds and sends the confirmation; throws if the email does not go. */
  private async deliverConfirmation(order: ShopOrderWithItems, baseUrl: string): Promise<void> {
    const [ccEmails, contact] = await Promise.all([getRegistrationCcEmails(), getContactDetails()]);
    const cc = ccEmails.filter((email) => email !== order.email);
    // INVOICE: once the invoice format is settled, render it here (as renderReceipt does for the
    // other payments) and pass it as `attachments: [{ filename, content, contentType }]`.
    await Mailer.send(
      shopOrderConfirmationEmail({ order, orderUrl: `${baseUrl}${shopOrderPath(order.orderId)}`, cc, baseUrl, contact })
    );
  }
}
