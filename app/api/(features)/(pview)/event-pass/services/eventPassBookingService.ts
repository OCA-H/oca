import "server-only";
import crypto from "node:crypto";
import { HttpError, type FieldErrors } from "@/app/api/core/httpError";
import { CcAvenue, type CcAvenueCheckout, type GatewayResult } from "@/app/api/core/ccavenue";
import { acceptsResult, emailFailed, isRecheckable, manualPayment, REJECTED, rejectionNote, settle } from "@/app/api/core/paymentReconciliation";
import { Mailer } from "@/app/api/core/mailer";
import { PASS_RECEIPT_ACCOUNT, renderReceipt } from "@/app/api/core/receiptCard";
import type { SessionData } from "@/app/api/core/session";
import { UserRepository } from "@/app/api/(features)/(pview)/auth/repository/userRepository";
import { getContactDetails, getRegistrationCcEmails } from "@/app/api/(features)/(pview)/site/services/siteContentService";
import { EventPassRepository } from "../repository/eventPassRepository";
import { EventPassBookingRepository } from "../repository/eventPassBookingRepository";
import type { EventPass } from "../schema/eventPassSchema";
import type {
  BookingLineItem,
  EventPassBooking,
  EventPassPaymentStatus,
} from "../schema/eventPassBookingSchema";
import { passCardDesign, renderPassCard } from "./eventPassCard";
import { eventPassConfirmationEmail } from "./eventPassConfirmationEmail";

/** Add-on prices used when a pass's metadata does not set its own. */
const DEFAULT_TEACHER_PRICE = 5000;
const DEFAULT_CHILD_UNDER12_PRICE = 2500;
const DEFAULT_CHILD_ABOVE12_PRICE = 3000;

/** The most the booking form offers; anything above is rejected. */
const MAX_TEACHERS = 10;
const MAX_CHILDREN = 6;
const MAX_SPOUSE_NAME = 150;

export interface EventPassCheckout extends CcAvenueCheckout {
  orderId: string;
}

export interface EventPassOrderSummary {
  orderId: string;
  status: EventPassPaymentStatus;
  eventName: string;
  passLabel: string;
  lineItems: BookingLineItem[];
  amount: number;
  currency: string;
  fullName: string;
  firstName: string;
  memberId: string;
  email: string;
  spouseName: string | null;
  trackingId: string | null;
  bankRefNo: string | null;
  paymentMode: string | null;
  message: string | null;
  paidAt: Date | null;
  updatedAt: Date;
}

/** "pr•••@gmail.com": enough for the member to recognise, without exposing it by order number. */
const maskEmail = (email: string) => {
  const [local, domain] = email.split("@");
  return `${local.slice(0, 2)}•••@${domain}`;
};

/** CCAvenue sends the literal "null" for fields it has no value for. */
const gatewayValue = (value: string | null) => (value && value !== "null" ? value : null);

/** CCAvenue allows up to 30 alphanumeric characters. */
const newOrderId = () =>
  `OCAP${Date.now().toString(36)}${crypto.randomBytes(5).toString("hex")}`.toUpperCase();

const metaPrice = (pass: EventPass, key: string, fallback: number) => {
  const value = pass.metadata?.[key];
  return typeof value === "number" && value >= 0 ? value : fallback;
};

/** Whole number from 0 to max, or null when the value is anything else. */
const count = (value: unknown, max: number): number | null => {
  if (value === undefined || value === null || value === "") return 0;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
};

/** "Dr. Asha Rao" → "Asha": the full name is stored with the member's title. */
const firstName = (fullName: string) =>
  fullName.replace(/^(mr|mrs|ms|miss|dr|prof|col|capt|maj|gen|lt|brig|rev|hon)\.?\s+/i, "").split(" ")[0];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Batch years a pass is limited to, read from its eligibility text ("Batch 2015–25 only"), or null
 * when it is open to every batch.
 */
const batchRange = (eligibility: string | null): [number, number] | null => {
  const match = eligibility?.match(/(\d{4})\s*[–-]\s*(\d{2,4})/);
  if (!match) return null;
  const from = Number(match[1]);
  const to = match[2].length === 2 ? Math.floor(from / 100) * 100 + Number(match[2]) : Number(match[2]);
  return [from, to];
};

export class EventPassBookingService {
  constructor(
    private readonly passes: EventPassRepository,
    private readonly bookings: EventPassBookingRepository,
    private readonly users: UserRepository
  ) {}

  /**
   * Prices the member's choice from event_passes (never from the client), stores it as a pending
   * booking and returns the encrypted CCAvenue request the browser posts to the gateway.
   */
  async checkout(session: SessionData, payload: Record<string, unknown>, baseUrl: string): Promise<EventPassCheckout> {
    const eventName = typeof payload.eventName === "string" && payload.eventName.trim() ? payload.eventName.trim() : "annual-dinner";
    const passId = typeof payload.passId === "string" ? payload.passId.trim() : "";
    if (!passId) throw HttpError.badRequest("Please choose a pass.", { passId: "Please choose a pass." });

    const pass = await this.passes.findByPassId(eventName, passId);
    if (!pass) throw HttpError.notFound("This pass is no longer available.");
    if (pass.status !== "active") throw HttpError.conflict(`${pass.label} is not open for booking yet.`);
    if (pass.availableQuantity !== null && pass.availableQuantity <= 0) {
      throw HttpError.conflict(`${pass.label} is sold out.`);
    }

    const user = await this.users.findById(session.user.id);
    if (!user || user.status !== "active") throw HttpError.unauthorized("Please sign in again to buy a pass.");
    if (!user.email) throw HttpError.badRequest("Please add your email address in My Account first, so we can send you the pass.");
    const email = user.email;

    const range = batchRange(pass.batchEligibility);
    if (range) {
      const batch = Number.parseInt(user.batchYear ?? "", 10);
      if (!(batch >= range[0] && batch <= range[1])) {
        throw HttpError.forbidden(
          `${pass.tierTitle} passes are for batches ${range[0]}–${range[1]}. ` +
            (Number.isNaN(batch) ? "Your profile has no batch year on record." : `Your batch on record is ${user.batchYear}.`)
        );
      }
    }

    const fields: FieldErrors = {};
    const teachers = pass.allowsTeacherSponsorship ? count(payload.teachers, MAX_TEACHERS) : 0;
    const under12 = pass.allowsChildren ? count(payload.under12, MAX_CHILDREN) : 0;
    const above12 = pass.allowsChildren ? count(payload.above12, MAX_CHILDREN) : 0;
    if (teachers === null) fields.teachers = `Choose between 0 and ${MAX_TEACHERS} teachers.`;
    if (under12 === null) fields.under12 = `Choose between 0 and ${MAX_CHILDREN} children.`;
    if (above12 === null) fields.above12 = `Choose between 0 and ${MAX_CHILDREN} children.`;
    const spouseName = pass.includesSpouse && typeof payload.spouseName === "string" ? payload.spouseName.trim() : "";
    if (spouseName.length > MAX_SPOUSE_NAME) fields.spouseName = "Spouse name is too long.";
    if (Object.keys(fields).length > 0 || teachers === null || under12 === null || above12 === null) {
      throw HttpError.badRequest("Some details need fixing.", fields);
    }

    const lineItems: BookingLineItem[] = [{ label: pass.label, amount: pass.price }];
    if (teachers > 0) {
      lineItems.push({
        label: `Sponsor ${plural(teachers, "teacher", "teachers")}`,
        amount: teachers * metaPrice(pass, "teacherSponsorPrice", DEFAULT_TEACHER_PRICE),
      });
    }
    if (under12 > 0) {
      lineItems.push({
        label: `${plural(under12, "child", "children")} under 12`,
        amount: under12 * metaPrice(pass, "childUnder12Price", DEFAULT_CHILD_UNDER12_PRICE),
      });
    }
    if (above12 > 0) {
      lineItems.push({
        label: `${plural(above12, "child", "children")} above 12`,
        amount: above12 * metaPrice(pass, "childAbove12Price", DEFAULT_CHILD_ABOVE12_PRICE),
      });
    }
    const amount = lineItems.reduce((sum, item) => sum + item.amount, 0);
    if (amount <= 0) throw HttpError.conflict(`${pass.label} has no price set yet.`);

    const booking = await this.bookings.create({
      orderId: newOrderId(),
      eventName,
      eventPassId: pass.id,
      passId: pass.passId,
      passLabel: pass.label,
      userId: user.id,
      memberId: user.memberId,
      fullName: user.fullName,
      email,
      mobile: user.mobile,
      spouseName: spouseName || null,
      teachers,
      childrenUnder12: under12,
      childrenAbove12: above12,
      lineItems,
      amount,
      currency: pass.currency,
    });

    const address = (user.metadata?.address ?? {}) as Record<string, string | null | undefined>;
    const responseUrl = `${baseUrl}/api/event-pass/payment/response`;
    const checkout = CcAvenue.buildCheckout({
      order_id: booking.orderId,
      amount: booking.amount.toFixed(2),
      redirect_url: responseUrl,
      cancel_url: responseUrl,
      billing_name: user.fullName,
      billing_email: email,
      billing_tel: user.mobile ?? "",
      billing_address: [address.line1, address.line2, address.line3].filter(Boolean).join(", "),
      billing_city: address.city ?? "",
      billing_state: address.state ?? "",
      billing_zip: address.zip ?? "",
      billing_country: address.country ?? "",
      merchant_param1: "Event pass",
      merchant_param2: `${eventName}:${pass.passId}`,
      merchant_param3: user.memberId,
    });

    return { ...checkout, orderId: booking.orderId };
  }

  /** Applies the result CCAvenue posts back to redirect_url. */
  async handleGatewayResponse(encResp: string, baseUrl: string): Promise<EventPassBooking> {
    return this.applyResult(CcAvenue.parseResult(encResp), baseUrl);
  }

  /**
   * Settles a booking from CCAvenue's Order Status API, for a member whose browser never came back
   * from the gateway, and resends a paid booking's pass if its email failed. Returns the booking as
   * it now stands.
   */
  async reconcile(booking: EventPassBooking, baseUrl: string): Promise<EventPassBooking> {
    if (booking.status === "paid") {
      await this.sendPass(booking, baseUrl);
      return booking;
    }
    const result = settle(booking, await CcAvenue.fetchStatus(booking.orderId));
    return result ? this.applyResult(result, baseUrl) : booking;
  }

  /** Bookings for the payment check (see EventPassBookingRepository.findUnsettled). */
  findUnsettled(since: { unpaid: Date; paid: Date }, limit: number): Promise<EventPassBooking[]> {
    return this.bookings.findUnsettled(since, limit);
  }

  /**
   * Marks an unpaid order paid on an admin's word, after they found the payment in the CCAvenue
   * dashboard: for when the Order Status API cannot be reached. Goes through the same steps as a
   * payment from CCAvenue, so the member gets the same email.
   */
  async confirmManually(orderId: string, reference: string, confirmedBy: { id: number; name: string }, baseUrl: string): Promise<EventPassBooking> {
    const booking = await this.bookings.findByOrderId(orderId.trim());
    if (!booking) throw HttpError.notFound("We could not find this pass order.");
    if (booking.status === "paid") throw HttpError.conflict("This booking is already paid.");
    return this.applyResult(manualPayment(booking, reference, confirmedBy), baseUrl);
  }

  /**
   * Emails a paid booking's pass again, on an admin's request: when the member lost it, or the first
   * one never arrived. Unlike the automatic send, a failure is thrown, so the admin sees why.
   */
  async resendPass(orderId: string, baseUrl: string): Promise<EventPassBooking> {
    const booking = await this.bookings.findByOrderId(orderId.trim());
    if (!booking) throw HttpError.notFound("We could not find this pass order.");
    if (booking.status !== "paid") throw HttpError.conflict("Only a paid booking has a pass to email.");
    // Not sent yet: claim it, so the payment check does not send it at the same moment.
    const claimed = !booking.passEmailSentAt;
    if (claimed && !(await this.bookings.claimPassEmail(booking.id))) {
      throw HttpError.conflict("The pass is being emailed right now. Refresh the list in a minute.");
    }
    try {
      await this.deliverPass(booking, baseUrl);
    } catch (error) {
      console.error(`Pass order ${booking.orderId}: resending the pass to ${booking.email} failed:`, error);
      if (claimed) await this.bookings.releasePassEmail(booking.id).catch(() => {});
      throw emailFailed(booking.email, error);
    }
    return (await this.bookings.findByOrderId(booking.orderId)) ?? booking;
  }

  /**
   * Closes an unpaid booking on an admin's word (a duplicate, a test, a booking the Secretariat will
   * not honour). The payment check then leaves it alone; a payment CCAvenue later reports still
   * marks it paid, since the money was taken.
   */
  async reject(orderId: string, reason: string, rejectedBy: { id: number; name: string }): Promise<EventPassBooking> {
    const booking = await this.bookings.findByOrderId(orderId.trim());
    if (!booking) throw HttpError.notFound("We could not find this pass order.");
    if (booking.status === "paid") throw HttpError.conflict("This booking is paid, so it cannot be rejected.");
    if (booking.status === REJECTED) throw HttpError.conflict("This booking is already rejected.");
    const updated = await this.bookings.markUnpaid(booking.id, { status: REJECTED, gatewayMessage: rejectionNote(reason, rejectedBy) });
    if (!updated) throw HttpError.conflict("This booking was paid a moment ago, so it was not rejected.");
    console.info(`Pass order ${booking.orderId} rejected by admin ${rejectedBy.id}.`);
    return updated;
  }

  /**
   * Applies a payment result, from the redirect or the Order Status API. Safe to call more than once
   * for the same order, from both at the same moment: a paid booking is never changed again, and
   * stock is only taken, and the pass emailed, once.
   */
  private async applyResult(result: GatewayResult, baseUrl: string): Promise<EventPassBooking> {
    const booking = result.orderId ? await this.bookings.findByOrderId(result.orderId) : null;
    if (!booking) throw HttpError.notFound("We could not find this pass order.");
    if (booking.status === "paid") {
      await this.sendPass(booking, baseUrl);
      return booking;
    }
    if (!acceptsResult(booking, result)) return booking;
    if (booking.status === REJECTED) console.error(`Pass order ${booking.orderId} was rejected, but CCAvenue reports a payment for it.`);

    let status = result.outcome;
    let message = result.message;
    if (status === "paid" && result.amount !== booking.amount) {
      console.error(`Pass order ${booking.orderId}: paid ${result.amount}, expected ${booking.amount}.`);
      status = "failed";
      message = "The amount paid did not match the pass total.";
    }

    const gateway = {
      trackingId: result.trackingId,
      bankRefNo: result.bankRefNo,
      paymentMode: result.paymentMode,
      gatewayStatus: result.gatewayStatus?.slice(0, 30) ?? null,
      gatewayMessage: message?.slice(0, 255) ?? null,
      gatewayResponse: result.raw,
    };

    const updated =
      status === "paid"
        ? await this.bookings.markPaid(booking.id, gateway)
        : await this.bookings.markUnpaid(booking.id, { ...gateway, status });
    if (updated?.oversold) {
      console.error(`Pass order ${booking.orderId} was paid after ${booking.passLabel} sold out; follow up with the member.`);
    }
    if (status === "paid" && updated) await this.sendPass(updated, baseUrl);
    // null means another response marked it paid first.
    return updated ?? (await this.bookings.findByOrderId(booking.orderId)) ?? booking;
  }

  /**
   * Emails the member their pass, with their name, member ID and batch written on it, and the receipt
   * for the payment, copying the addresses set under Email settings in the admin panel. A failure is
   * logged, not thrown: the payment is already recorded, and the payment check retries the email.
   */
  private async sendPass(booking: EventPassBooking, baseUrl: string): Promise<void> {
    if (booking.passEmailSentAt) return;
    if (!(await this.bookings.claimPassEmail(booking.id))) return;
    try {
      await this.deliverPass(booking, baseUrl);
    } catch (error) {
      console.error(`Pass order ${booking.orderId}: pass email to ${booking.email} failed:`, error);
      await this.bookings.releasePassEmail(booking.id).catch(() => {});
    }
  }

  /** Renders the member's pass and receipt and emails them; throws if the email does not go. */
  private async deliverPass(booking: EventPassBooking, baseUrl: string): Promise<void> {
    const [pass, user] = await Promise.all([
      this.passes.findById(booking.eventPassId),
      this.users.findById(booking.userId),
    ]);
    const includesSpouse = pass?.includesSpouse ?? Boolean(booking.spouseName);
    const batch = user?.batchYear;
    const [card, receipt] = await Promise.all([
      renderPassCard(passCardDesign({ eventName: booking.eventName, passId: booking.passId, includesSpouse, name: `${pass?.tierTitle ?? ""} ${booking.passLabel}` }), {
        memberName: booking.fullName,
        spouseName: booking.spouseName,
        memberId: booking.memberId,
        batch,
        passTitle: pass?.tierTitle ?? booking.passLabel,
      }),
      renderReceipt({
        receiptNo: booking.orderId,
        paidAt: booking.paidAt ?? booking.updatedAt,
        receivedFrom: booking.fullName,
        amount: booking.amount,
        paymentMode: gatewayValue(booking.paymentMode),
        paymentReference: gatewayValue(booking.trackingId),
        onAccountOf: PASS_RECEIPT_ACCOUNT,
      }),
    ]);
    const [ccEmails, contact] = await Promise.all([getRegistrationCcEmails(), getContactDetails()]);
    const cc = ccEmails.filter((email) => email !== booking.email);
    await Mailer.send(eventPassConfirmationEmail({ booking, card, receipt, includesSpouse, batch, cc, baseUrl, contact }));
  }

  /** The event an order is for, or null when there is no such order. */
  async eventNameOf(orderId: string): Promise<string | null> {
    return (await this.bookings.findByOrderId(orderId.trim()))?.eventName ?? null;
  }

  /**
   * The order as the status page shows it. An unpaid order is checked with CCAvenue first, so a
   * member whose payment went through without the redirect, or whose bank answered late, sees it paid.
   */
  async getOrderSummary(orderId: string, baseUrl: string): Promise<EventPassOrderSummary> {
    let booking = await this.bookings.findByOrderId(orderId.trim());
    if (!booking) throw HttpError.notFound("We could not find this pass order.");
    if (isRecheckable(booking)) {
      booking = await this.reconcile(booking, baseUrl).catch((error) => {
        console.error(`Pass order ${orderId}: CCAvenue status check failed:`, error);
        return booking!;
      });
    }

    return {
      orderId: booking.orderId,
      status: booking.status as EventPassPaymentStatus,
      eventName: booking.eventName,
      passLabel: booking.passLabel,
      lineItems: booking.lineItems,
      amount: booking.amount,
      currency: booking.currency,
      fullName: booking.fullName,
      firstName: firstName(booking.fullName),
      memberId: booking.memberId,
      email: maskEmail(booking.email),
      spouseName: booking.spouseName,
      trackingId: gatewayValue(booking.trackingId),
      bankRefNo: gatewayValue(booking.bankRefNo),
      paymentMode: gatewayValue(booking.paymentMode),
      message: gatewayValue(booking.gatewayMessage),
      paidAt: booking.paidAt,
      updatedAt: booking.updatedAt,
    };
  }
}
