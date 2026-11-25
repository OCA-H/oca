import "server-only";
import type { Attachment } from "nodemailer/lib/mailer";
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
  emailSubhead,
  escapeHtml,
  formatPaidOn,
  formatRupees,
  iconBadge,
  type EmailDetailRow,
} from "@/app/api/core/emailLayout";
import { SHOP_SETTINGS } from "../catalog/shopCatalog";
import type { ShopOrderWithItems } from "../schema/shopOrderSchema";

/** CCAvenue sends the literal "null" for fields it has no value for. */
const gatewayValue = (value: string | null) => (value && value !== "null" ? value : null);

/** "Dr. Asha Rao" → "Asha". */
const firstName = (fullName: string) =>
  fullName.replace(/^(mr|mrs|ms|miss|dr|prof|col|capt|maj|gen|lt|brig|rev|hon)\.?\s+/i, "").split(" ")[0];

/** "Columban Polo · Size M × 2". */
export const itemLine = (item: ShopOrderWithItems["items"][number]) =>
  `${item.productName}${item.size ? ` · Size ${item.size}` : item.unit ? ` · ${item.unit}` : ""} × ${item.quantity}`;

/** The delivery address on separate lines. */
export const addressLines = (order: ShopOrderWithItems) =>
  [order.addressLine1, order.addressLine2, `${order.city}, ${order.state} ${order.pincode}`].filter(Boolean) as string[];

/**
 * The email sent once a shop order is paid: what was bought, what was paid, and where it is going.
 * `orderUrl` opens the order in the member's order history. `attachments` is for the invoice: the
 * service passes none until the invoice format is settled (see ShopOrderService.deliverConfirmation).
 */
export function shopOrderConfirmationEmail(params: {
  order: ShopOrderWithItems;
  orderUrl: string;
  cc: string[];
  baseUrl: string;
  contact: ContactDetailsContent;
  attachments?: Attachment[];
}): MailMessage {
  const { order, orderUrl, cc, baseUrl, contact, attachments = [] } = params;
  const amount = formatRupees(order.amount);
  const paymentMode = gatewayValue(order.paymentMode);
  const trackingId = gatewayValue(order.trackingId);
  const address = addressLines(order);

  const itemRows: EmailDetailRow[] = order.items.map((item) => ({ icon: "receipt", label: itemLine(item), value: formatRupees(item.lineTotal) }));
  itemRows.push(
    { icon: "check", label: "Delivery", value: order.deliveryCharge ? formatRupees(order.deliveryCharge) : "Included" },
    { icon: "rupee", label: "Total paid", value: amount }
  );

  const paymentRows: EmailDetailRow[] = [
    { icon: "card", label: "Order number", value: order.orderId },
    { icon: "calendar", label: "Paid on", value: formatPaidOn(order.paidAt ?? order.updatedAt) },
  ];
  if (paymentMode) paymentRows.push({ icon: "card", label: "Payment method", value: paymentMode === "Unified Payments" ? "UPI" : paymentMode });
  if (trackingId) paymentRows.push({ icon: "shield", label: "CCAvenue reference", value: trackingId });

  const deliveryRows: EmailDetailRow[] = [
    { icon: "user", label: "Deliver to", value: order.fullName },
    { icon: "pin", label: "Address", value: address.join(", ") },
    { icon: "phone", label: "Mobile", value: order.mobile },
  ];

  const deliveryLine = `${SHOP_SETTINGS.deliveryTitle}. A person from our team will contact you on ${order.mobile} with delivery updates.`;
  const helpLine = `Questions about your order? Write to the Secretariat at ${contact.email} or call ${contact.phone}, and quote ${order.orderId}.`;

  const html = emailLayout({
    baseUrl,
    contact,
    title: `Your OCA Shop order ${order.orderId}`,
    preheader: `Order ${order.orderId} is confirmed and paid: ${amount}. ${SHOP_SETTINGS.deliveryTitle}.`,
    footerNote: "Please keep this email as the confirmation of your order and payment.",
    rows: `${emailHero({
      badge: iconBadge("check", "white", { size: 64, bg: C.brand, ring: C.gold }),
      eyebrow: "Order confirmed",
      title: `Thank you, ${firstName(order.fullName)}!`,
      lead: `Your order ${order.orderId} is confirmed and paid.`,
    })}
      ${emailBody(`
        ${emailParagraph(`Dear ${escapeHtml(order.fullName)},`)}
        ${emailParagraph(
          `Thank you for shopping with the Old Columbans Association. We have received your payment of <b>${escapeHtml(amount)}</b>, and your order is being prepared. ${escapeHtml(deliveryLine)}`,
          { soft: true, margin: "0 0 4px" }
        )}
        ${emailSubhead("Your order")}
        ${emailDetails(itemRows)}
        ${emailSubhead("Delivering to")}
        ${emailDetails(deliveryRows)}
        ${emailSubhead("Payment details")}
        ${emailDetails(paymentRows)}
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0;"><tr><td>${emailButton(orderUrl, "View your order")}</td></tr></table>
        ${emailNote(escapeHtml(helpLine).replace(escapeHtml(contact.email), emailContactLink(contact)))}
        ${emailSignOff("With warm regards", contact)}
      `)}`,
  });

  const text = `Dear ${order.fullName},

Thank you for shopping with the Old Columbans Association. We have received your payment of ${amount}, and your order is being prepared. ${deliveryLine}

YOUR ORDER
${itemRows.map(({ label, value }) => `${label}: ${value}`).join("\n")}

DELIVERING TO
${order.fullName}
${address.join("\n")}
Mobile: ${order.mobile}

PAYMENT DETAILS
${paymentRows.map(({ label, value }) => `${label}: ${value}`).join("\n")}

View your order: ${orderUrl}

${helpLine}

Please keep this email as the confirmation of your order and payment.

With warm regards,
${contactSignature(contact)}`;

  return {
    to: order.email,
    ...(cc.length > 0 && { cc }),
    subject: `Order confirmed: ${order.orderId} – OCA Shop`,
    text,
    html,
    ...(attachments.length > 0 && { attachments }),
  };
}
