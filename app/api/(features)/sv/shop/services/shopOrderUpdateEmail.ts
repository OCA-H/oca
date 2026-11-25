import "server-only";
import type { MailMessage } from "@/app/api/core/mailer";
import type { ContactDetailsContent } from "@/app/api/(features)/(pview)/site/schema/sectionSpecs";
import {
  EMAIL_COLORS as C,
  contactSignature,
  emailBody,
  emailButton,
  emailContactLink,
  emailDetails,
  emailHero,
  emailLayout,
  emailNote,
  emailParagraph,
  emailSignOff,
  escapeHtml,
  formatPaidOn,
  formatRupees,
  iconBadge,
  type EmailDetailRow,
} from "@/app/api/core/emailLayout";
import type { ShopOrderWithItems } from "../schema/shopOrderSchema";

/**
 * The email sent when an admin cancels a paid order (with or without a refund), or refunds one:
 * what happened, why, and when to expect the money back.
 */
export function shopOrderUpdateEmail(params: {
  order: ShopOrderWithItems;
  kind: "cancelled" | "refunded";
  orderUrl: string;
  baseUrl: string;
  contact: ContactDetailsContent;
}): MailMessage {
  const { order, kind, orderUrl, baseUrl, contact } = params;
  const refunded = order.refundStatus === "refunded" && order.refundAmount;
  const amount = formatRupees(refunded ? order.refundAmount! : order.amount);
  const cancelled = kind === "cancelled";

  const title = cancelled ? `Your order ${order.orderId} has been cancelled` : `Your refund for order ${order.orderId}`;
  const lead = cancelled
    ? refunded
      ? `We have cancelled your order and refunded ${amount}.`
      : "We have cancelled your order."
    : `We have refunded ${amount} for your order.`;

  const refundLine = refunded
    ? order.refundMethod === "ccavenue"
      ? `${amount} has been refunded to the card, UPI or bank account you paid with. Banks usually show it within 5 to 7 working days.`
      : `${amount} has been refunded to you (reference ${order.refundReference}).`
    : `If you are owed a refund, the Secretariat will be in touch about it.`;

  const rows: EmailDetailRow[] = [
    { icon: "card", label: "Order number", value: order.orderId },
    { icon: "receipt", label: "Items", value: order.items.map((i) => `${i.productName} × ${i.quantity}`).join(", ") },
    { icon: "rupee", label: "Amount paid", value: formatRupees(order.amount) },
  ];
  if (cancelled && order.cancelReason) rows.push({ icon: "check", label: "Reason", value: order.cancelReason });
  if (refunded) {
    rows.push({ icon: "rupee", label: "Refunded", value: amount });
    if (order.refundedAt) rows.push({ icon: "calendar", label: "Refunded on", value: formatPaidOn(order.refundedAt) });
    if (order.refundReference) rows.push({ icon: "shield", label: "Refund reference", value: order.refundReference });
  }

  const help = `Questions? Write to the Secretariat at ${contact.email} or call ${contact.phone}, and quote ${order.orderId}.`;

  const html = emailLayout({
    baseUrl,
    contact,
    title,
    preheader: lead,
    rows: `${emailHero({
      badge: iconBadge(cancelled ? "receipt" : "rupee", "white", { size: 64, bg: C.brandDeep, ring: C.gold }),
      eyebrow: cancelled ? "Order cancelled" : "Refund issued",
      title: cancelled ? "Your order has been cancelled" : "Your refund is on its way",
      lead,
    })}
      ${emailBody(`
        ${emailParagraph(`Dear ${escapeHtml(order.fullName)},`)}
        ${emailParagraph(escapeHtml(refundLine), { soft: true, margin: "0 0 18px" })}
        ${emailDetails(rows)}
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0;"><tr><td>${emailButton(orderUrl, "View your order")}</td></tr></table>
        ${emailNote(escapeHtml(help).replace(escapeHtml(contact.email), emailContactLink(contact)))}
        ${emailSignOff("With warm regards", contact)}
      `)}`,
  });

  const text = `Dear ${order.fullName},

${lead}

${refundLine}

${rows.map(({ label, value }) => `${label}: ${value}`).join("\n")}

View your order: ${orderUrl}

${help}

With warm regards,
${contactSignature(contact)}`;

  return { to: order.email, subject: `${title} – OCA Shop`, text, html };
}
