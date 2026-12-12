import { ApiError, apiRequest } from "@/app/(view)/common/services/api.service";
import { ROUTES } from "@/app/(view)/common/helper/routes";
import { signOutMember } from "@/app/(view)/common/helper/useAuth";
import type { SectionData, SiteSectionKey } from "@/app/api/(features)/(pview)/site/schema/sectionSpecs";

export type { SectionData, SectionItem, SectionSpec, FieldSpec, FileKindName, ListSpec, ShowWhen, SiteSectionKey } from "@/app/api/(features)/(pview)/site/schema/sectionSpecs";

/** What a section upload is; the server holds each to its own limits (images 10 MB, videos 20 MB, PDFs 25 MB, MP3s 20 MB). */
export type { MemberRow } from "@/app/api/(features)/sv/oca-admin/schema";
import type { MemberRow } from "@/app/api/(features)/sv/oca-admin/schema";

export type MediaKind = "image" | "video" | "document" | "audio";

/** How each kind of upload is named in messages. */
const MEDIA_LABELS: Record<MediaKind, string> = { image: "image", video: "video", document: "PDF", audio: "recording" };

/**
 * Calls an admin API. A 401 means the session is over: sign out and come back here after signing
 * in again. A 403 (not an admin) is left to the page, which says so; the member stays signed in.
 */
async function adminRequest<T>(url: string, options?: Parameters<typeof apiRequest>[1]): Promise<T> {
  try {
    return await apiRequest<T>(url, options);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && typeof window !== "undefined") {
      await signOutMember();
      const back = `${window.location.pathname}${window.location.search}`;
      window.location.replace(`${ROUTES.MEMBER_SIGNIN}?redirect=${encodeURIComponent(back)}`);
    }
    throw error;
  }
}

/**
 * Where a section editor loads, saves and uploads: the Super Admin panel's API (every section), or
 * the OCA admin console's (the sections admins may edit too, e.g. News & Notices and Our Gallery).
 */
export const SECTION_API = { superAdmin: "/api/sv/admin", ocaAdmin: "/api/sv/oca-admin" } as const;
export type SectionApiBase = (typeof SECTION_API)[keyof typeof SECTION_API];

export interface AdminUser {
  id: number;
  memberId: string;
  fullName: string;
  email: string;
  role: string;
}

export interface SectionSummary {
  key: SiteSectionKey;
  /** ISO time of the last save; null while the section shows its original content. */
  updatedAt: string | null;
  isDefault: boolean;
}

export interface SectionContent extends SectionSummary {
  data: SectionData;
}

/** An event's pass (Annual Dinner, Golf Tournament), with how many were paid for and the money they took. */
export interface AdminEventPass {
  id: number;
  eventName: string;
  passId: string;
  tierTitle: string;
  title: string;
  label: string;
  description: string | null;
  batchEligibility: string | null;
  /** Add-ons the event page offers with this pass. */
  includesSpouse: boolean;
  allowsChildren: boolean;
  allowsTeacherSponsorship: boolean;
  price: number;
  currency: string;
  /** Null: not limited. */
  totalQuantity: number | null;
  availableQuantity: number | null;
  status: "active" | "locked" | string;
  statusNote: string | null;
  displayOrder: number;
  updatedAt: string;
  paid: number;
  revenue: number;
}

/** What the admin can change on a pass. */
export interface EventPassChanges {
  /** The pass's line on the card, e.g. "Single" or "With spouse". */
  title: string;
  label: string;
  includesSpouse: boolean;
  allowsChildren: boolean;
  allowsTeacherSponsorship: boolean;
  description: string;
  batchEligibility: string;
  price: number;
  /** Null with availableQuantity: the pass is not limited. */
  totalQuantity: number | null;
  /** Maintained automatically by the database based on totalQuantity and paid bookings. */
  availableQuantity?: number | null;
  status: string;
  statusNote: string;
  displayOrder: number;
}

export type BookingStatus = "pending" | "paid" | "failed" | "cancelled" | "rejected";

export interface AdminBooking {
  id: number;
  orderId: string;
  eventName: string;
  passId: string;
  passLabel: string;
  memberId: string;
  fullName: string;
  email: string;
  mobile: string | null;
  spouseName: string | null;
  teachers: number;
  childrenUnder12: number;
  childrenAbove12: number;
  amount: number;
  currency: string;
  status: BookingStatus;
  oversold: boolean;
  paymentMode: string | null;
  trackingId: string | null;
  gatewayMessage: string | null;
  paidAt: string | null;
  /** Whether the pass has been emailed. */
  emailSent: boolean;
  createdAt: string;
}

export type PaymentStatus = BookingStatus;

/** A membership application and its payment. */
export interface AdminMembership {
  id: number;
  orderId: string;
  membershipType: string;
  fullName: string;
  batchYear: string;
  email: string;
  mobile: string;
  city: string;
  country: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMode: string | null;
  trackingId: string | null;
  gatewayMessage: string | null;
  /** Whether the member's account exists; made when the payment is confirmed. */
  hasAccount: boolean;
  paidAt: string | null;
  /** Whether the welcome email has gone. */
  emailSent: boolean;
  createdAt: string;
}

/** A contribution and its payment. */
export interface AdminContribution {
  id: number;
  orderId: string;
  fundLabel: string;
  units: number | null;
  unitLabel: string | null;
  donorName: string;
  batch: string | null;
  email: string;
  mobile: string;
  wants80g: boolean;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMode: string | null;
  trackingId: string | null;
  gatewayMessage: string | null;
  paidAt: string | null;
  /** Whether the thank-you email has gone. */
  emailSent: boolean;
  createdAt: string;
}

/** A shop product as the OCA admin console edits it (see the API's shopProductService). */
export interface AdminShopProduct {
  id: number;
  slug: string;
  name: string;
  price: number;
  short: string;
  about: string[];
  care: string;
  /** Uploaded photos, the main one first. */
  images: string[];
  kind: string;
  color: string;
  crest?: "gold";
  /** A size chart for a product sold in sizes. */
  chart?: string;
  unit?: string;
  soldOut?: boolean;
  /** False: hidden from the shop. */
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** What the product form sends. */
export interface ShopProductInput {
  name: string;
  /** Only read when creating; blank makes one from the name. */
  slug: string;
  price: number | string;
  short: string;
  about: string[];
  care: string;
  images: string[];
  kind: string;
  color: string;
  crest: boolean;
  /** "" for a one-size product. */
  chart: string;
  unit: string;
  soldOut: boolean;
  active: boolean;
  sortOrder: number | string;
}

/** A shop order: who, what, where to, and its payment and delivery. */
export interface AdminShopOrder {
  id: number;
  orderId: string;
  fullName: string;
  email: string;
  mobile: string;
  /** The delivery address on one line. */
  address: string;
  /** The address as it goes on the parcel, one line each. */
  addressLines: string[];
  items: { slug: string; name: string; size: string | null; unit: string | null; unitPrice: number; quantity: number; lineTotal: number }[];
  itemCount: number;
  itemTotal: number;
  deliveryCharge: number;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMode: string | null;
  trackingId: string | null;
  gatewayMessage: string | null;
  paidAt: string | null;
  /** Whether the order confirmation email has gone. */
  emailSent: boolean;
  deliveryStatus: "processing" | "shipped" | "delivered" | "cancelled";
  deliveryNote: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  /** null (none), "processing" (being refunded right now) or "refunded". */
  refundStatus: string | null;
  refundAmount: number | null;
  /** "ccavenue" or "manual". */
  refundMethod: string | null;
  refundReference: string | null;
  refundedAt: string | null;
  refundedBy: string | null;
  /** Whether the payment has a CCAvenue reference, so it can be refunded through CCAvenue. */
  canRefundOnline: boolean;
  createdAt: string;
}

/** How a refund is made: through CCAvenue, or recorded as made another way (with its reference). */
export type ShopRefundMethod = "ccavenue" | "manual";

/** The shop list's totals: payments, and how many paid orders are at each delivery step. */
export type ShopOrderSummary = PaymentSummary & { toShip: number; shipped: number; delivered: number };

/** How many records are in each payment state, and what the paid ones came to. */
export interface PaymentSummary {
  all: number;
  counts: Record<PaymentStatus, number>;
  paidAmount: number;
}

/** One page of a records list, with how many match in all and the list's totals. */
export interface PagedList<T, S extends PaymentSummary = PaymentSummary> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
  summary: S;
}

/** Which page of a list to fetch, and what to narrow it to. */
export interface ListQuery {
  page: number;
  status: string;
  q: string;
}

const listParams = ({ page, status, q }: ListQuery, extra: Record<string, string> = {}) =>
  new URLSearchParams({ ...extra, page: String(page), ...(status && { status }), ...(q.trim() && { q: q.trim() }) }).toString();

/** What a manual confirmation returns: the record as it now stands, and what happened to its email. */
export interface Confirmed<T> {
  data: T;
  message: string;
}

/** A contribution head (fund), with what has been given to it. */
export interface AdminFund {
  id: number;
  code: string;
  label: string;
  note: string | null;
  /** Set for a per-unit head (Sponsor a teacher); null when members choose the amount. */
  unitAmount: number | null;
  unitLabel: string | null;
  maxUnits: number | null;
  /** The amount members may choose, on a head without a unit price. */
  minAmount: number;
  maxAmount: number;
  status: "active" | "suspended" | string;
  sortOrder: number;
  updatedAt: string;
  /** Contributions of any status; a head with any cannot be deleted. */
  contributions: number;
  paid: number;
  raised: number;
}

export interface FundChanges {
  label: string;
  note: string;
  status: string;
  sortOrder: number;
  unitAmount: number | null;
  unitLabel: string | null;
  maxUnits: number | null;
  minAmount: number | null;
  maxAmount: number | null;
}

/** A head to add: its details, and whether members give any amount or pay per unit (fixed once added). */
export type NewFund = FundChanges & { kind: "amount" | "unit" };

export const adminService = {
  getMe: async (): Promise<AdminUser> => (await adminRequest<{ data: AdminUser }>("/api/sv/admin/me")).data,

  listSections: async (): Promise<SectionSummary[]> =>
    (await adminRequest<{ data: SectionSummary[] }>("/api/sv/admin/content")).data,

  getSection: async (key: SiteSectionKey, base: SectionApiBase = SECTION_API.superAdmin): Promise<SectionContent> =>
    (await adminRequest<{ data: SectionContent }>(`${base}/content/${encodeURIComponent(key)}`)).data,

  saveSection: async (key: SiteSectionKey, data: SectionData, base: SectionApiBase = SECTION_API.superAdmin): Promise<SectionContent> =>
    (await adminRequest<{ data: SectionContent }>(`${base}/content/${encodeURIComponent(key)}`, { method: "PUT", body: data })).data,

  /** One event's passes, e.g. "golf-tournament". */
  listPasses: async (event: string): Promise<AdminEventPass[]> =>
    (await adminRequest<{ data: AdminEventPass[] }>(`/api/sv/admin/event-passes?event=${encodeURIComponent(event)}`)).data,

  updatePass: async (id: number, changes: EventPassChanges): Promise<AdminEventPass> =>
    (await adminRequest<{ data: AdminEventPass }>(`/api/sv/admin/event-passes/${id}`, { method: "PATCH", body: changes })).data,

  /** A locked copy of the pass, with every seat free. */
  clonePass: async (id: number): Promise<AdminEventPass> =>
    (await adminRequest<{ data: AdminEventPass }>(`/api/sv/admin/event-passes/${id}/clone`, { method: "POST" })).data,

  /** One page of an event's bookings, newest first. */
  listBookings: (event: string, query: ListQuery): Promise<PagedList<AdminBooking, PaymentSummary & { oversold: number }>> =>
    adminRequest(`/api/sv/admin/event-pass-bookings?${listParams(query, { event })}`),

  /**
   * Marks an unpaid booking paid after the admin found the payment in the CCAvenue dashboard;
   * the member is emailed their pass.
   */
  confirmBooking: (orderId: string, reference: string): Promise<Confirmed<AdminBooking>> =>
    adminRequest(`/api/sv/admin/event-pass-bookings/${encodeURIComponent(orderId)}/confirm`, { method: "POST", body: { reference } }),
  /** Emails a paid order's confirmation again; the error says why if the mail server refused it. */
  resendBookingEmail: (orderId: string): Promise<Confirmed<AdminBooking>> =>
    adminRequest(`/api/sv/admin/event-pass-bookings/${encodeURIComponent(orderId)}/resend-email`, { method: "POST", body: {} }),
  /** Closes an unpaid order, with an optional reason. */
  rejectBooking: (orderId: string, reason: string): Promise<Confirmed<AdminBooking>> =>
    adminRequest(`/api/sv/admin/event-pass-bookings/${encodeURIComponent(orderId)}/reject`, { method: "POST", body: { reason } }),

  /** One page of membership applications, newest first. */
  listMemberships: (query: ListQuery): Promise<PagedList<AdminMembership>> => adminRequest(`/api/sv/admin/memberships?${listParams(query)}`),

  /** Marks an unpaid application paid; the member's account is made and the welcome email sent. */
  confirmMembership: (orderId: string, reference: string): Promise<Confirmed<AdminMembership>> =>
    adminRequest(`/api/sv/admin/memberships/${encodeURIComponent(orderId)}/confirm`, { method: "POST", body: { reference } }),
  /** Emails a paid order's confirmation again; the error says why if the mail server refused it. */
  resendMembershipEmail: (orderId: string): Promise<Confirmed<AdminMembership>> =>
    adminRequest(`/api/sv/admin/memberships/${encodeURIComponent(orderId)}/resend-email`, { method: "POST", body: {} }),
  /** Closes an unpaid order, with an optional reason. */
  rejectMembership: (orderId: string, reason: string): Promise<Confirmed<AdminMembership>> =>
    adminRequest(`/api/sv/admin/memberships/${encodeURIComponent(orderId)}/reject`, { method: "POST", body: { reason } }),

  /** One page of contributions, newest first. */
  /** One page of member accounts for the Admins panel; `staffOnly` narrows it to super admins and sub admins. */
  listMembers: (query: { page: number; q: string; staffOnly: boolean }): Promise<{ data: MemberRow[]; page: number; pageSize: number; total: number }> =>
    adminRequest(
      `/api/sv/oca-admin/members?${new URLSearchParams({
        page: String(query.page),
        pageSize: "15",
        ...(query.q.trim() && { q: query.q.trim() }),
        ...(query.staffOnly && { role: "staff" }),
      })}`
    ),

  /** Makes a member a sub admin ("admin") or takes it away ("member"). */
  setRole: (id: number, role: "admin" | "member"): Promise<{ data: MemberRow; message: string }> =>
    adminRequest(`/api/sv/oca-admin/members/${id}/role`, { method: "PUT", body: { role } }),

  listContributions: (query: ListQuery): Promise<PagedList<AdminContribution>> => adminRequest(`/api/sv/admin/contributions?${listParams(query)}`),

  /** Marks an unpaid contribution paid; the thank-you email is sent. */
  confirmContribution: (orderId: string, reference: string): Promise<Confirmed<AdminContribution>> =>
    adminRequest(`/api/sv/admin/contributions/${encodeURIComponent(orderId)}/confirm`, { method: "POST", body: { reference } }),
  /** Emails a paid order's confirmation again; the error says why if the mail server refused it. */
  resendContributionEmail: (orderId: string): Promise<Confirmed<AdminContribution>> =>
    adminRequest(`/api/sv/admin/contributions/${encodeURIComponent(orderId)}/resend-email`, { method: "POST", body: {} }),
  /** Closes an unpaid order, with an optional reason. */
  rejectContribution: (orderId: string, reason: string): Promise<Confirmed<AdminContribution>> =>
    adminRequest(`/api/sv/admin/contributions/${encodeURIComponent(orderId)}/reject`, { method: "POST", body: { reason } }),

  /** One page of shop orders, newest first. */
  listShopOrders: (query: ListQuery): Promise<PagedList<AdminShopOrder, ShopOrderSummary>> => adminRequest(`/api/sv/admin/shop-orders?${listParams(query)}`),
  /** One shop order, for its page in the console. */
  getShopOrder: async (orderId: string): Promise<AdminShopOrder> =>
    (await adminRequest<{ data: AdminShopOrder }>(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}`)).data,
  /** Marks an unpaid shop order paid; the order confirmation is emailed. */
  confirmShopOrder: (orderId: string, reference: string): Promise<Confirmed<AdminShopOrder>> =>
    adminRequest(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}/confirm`, { method: "POST", body: { reference } }),
  /** Emails a paid order's confirmation again; the error says why if the mail server refused it. */
  resendShopOrderEmail: (orderId: string): Promise<Confirmed<AdminShopOrder>> =>
    adminRequest(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}/resend-email`, { method: "POST", body: {} }),
  /** Closes an unpaid order, with an optional reason. */
  rejectShopOrder: (orderId: string, reason: string): Promise<Confirmed<AdminShopOrder>> =>
    adminRequest(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}/reject`, { method: "POST", body: { reason } }),
  /** Cancels a paid order that is not delivered; `refund` "none" leaves the payment as it is. */
  cancelShopOrder: (orderId: string, body: { reason: string; refund: ShopRefundMethod | "none"; reference: string }): Promise<Confirmed<AdminShopOrder>> =>
    adminRequest(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST", body }),
  /** Refunds a paid order in full, once. */
  refundShopOrder: (orderId: string, body: { method: ShopRefundMethod; reference: string }): Promise<Confirmed<AdminShopOrder>> =>
    adminRequest(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}/refund`, { method: "POST", body }),
  /** Moves a paid order to processing, shipped or delivered, with an optional note (courier, tracking number). */
  updateShopDelivery: (orderId: string, deliveryStatus: Exclude<AdminShopOrder["deliveryStatus"], "cancelled">, deliveryNote: string): Promise<Confirmed<AdminShopOrder>> =>
    adminRequest(`/api/sv/admin/shop-orders/${encodeURIComponent(orderId)}/delivery`, { method: "POST", body: { deliveryStatus, deliveryNote } }),

  listFunds: async (): Promise<AdminFund[]> => (await adminRequest<{ data: AdminFund[] }>("/api/sv/admin/contribution-funds")).data,

  createFund: async (fund: NewFund): Promise<AdminFund> =>
    (await adminRequest<{ data: AdminFund }>("/api/sv/admin/contribution-funds", { method: "POST", body: fund })).data,

  updateFund: async (id: number, changes: FundChanges): Promise<AdminFund> =>
    (await adminRequest<{ data: AdminFund }>(`/api/sv/admin/contribution-funds/${id}`, { method: "PATCH", body: changes })).data,

  deleteFund: async (id: number): Promise<void> => {
    await adminRequest(`/api/sv/admin/contribution-funds/${id}`, { method: "DELETE" });
  },

  /**
   * Uploads an image, video, PDF or recording for a section; the address to use for it comes back. The file goes
   * straight to storage, at an address our API hands out (Vercel turns away request bodies over
   * 4.5 MB), and the API then checks it.
   */
  uploadMedia: async (key: SiteSectionKey, file: File, kind: MediaKind = "image", base: SectionApiBase = SECTION_API.superAdmin): Promise<string> => {
    const { data: upload } = await adminRequest<{ data: { uploadUrl: string; name: string; contentType: string } }>(
      `${base}/media`,
      { method: "POST", body: { section: key, kind, fileName: file.name, contentType: file.type, size: file.size } }
    );
    const sent = await fetch(upload.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": upload.contentType, "cache-control": "public, max-age=31536000, immutable", "x-upsert": "false" },
      body: file,
    }).catch(() => null);
    if (!sent?.ok) {
      const message = `The ${MEDIA_LABELS[kind]} did not upload. Please check your connection and try again.`;
      throw new ApiError(message, sent?.status ?? 0, { [kind]: message });
    }
    const body = { section: key, kind, name: upload.name };
    return (await adminRequest<{ data: { url: string } }>(`${base}/media/confirm`, { method: "POST", body })).data.url;
  },

  /** Every shop product, hidden ones too, in shop order. */
  listShopProducts: async (): Promise<AdminShopProduct[]> => (await adminRequest<{ data: AdminShopProduct[] }>("/api/sv/admin/shop-products")).data,
  getShopProduct: async (id: number): Promise<AdminShopProduct> =>
    (await adminRequest<{ data: AdminShopProduct }>(`/api/sv/admin/shop-products/${id}`)).data,
  createShopProduct: (input: ShopProductInput): Promise<Confirmed<AdminShopProduct>> =>
    adminRequest("/api/sv/admin/shop-products", { method: "POST", body: input }),
  updateShopProduct: (id: number, input: ShopProductInput): Promise<Confirmed<AdminShopProduct>> =>
    adminRequest(`/api/sv/admin/shop-products/${id}`, { method: "PATCH", body: input }),
  deleteShopProduct: (id: number): Promise<Confirmed<AdminShopProduct>> =>
    adminRequest(`/api/sv/admin/shop-products/${id}`, { method: "DELETE" }),
  /**
   * Uploads a product photo and returns its address. The file goes straight to storage at an
   * address our API hands out, and the API then checks it. It is kept once the product is saved.
   */
  uploadShopProductImage: async (file: File): Promise<string> => {
    const { data: upload } = await adminRequest<{ data: { uploadUrl: string; name: string; contentType: string } }>(
      "/api/sv/admin/shop-products/media",
      { method: "POST", body: { fileName: file.name, contentType: file.type, size: file.size } }
    );
    const sent = await fetch(upload.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": upload.contentType, "cache-control": "public, max-age=31536000, immutable", "x-upsert": "false" },
      body: file,
    }).catch(() => null);
    if (!sent?.ok) {
      const message = "The photo did not upload. Please check your connection and try again.";
      throw new ApiError(message, sent?.status ?? 0, { images: message });
    }
    return (await adminRequest<{ data: { url: string } }>("/api/sv/admin/shop-products/media/confirm", { method: "POST", body: { name: upload.name } })).data.url;
  },

  /** Deletes files uploaded for a save that then failed. The server keeps any a saved section uses. */
  discardMedia: async (key: SiteSectionKey, urls: string[], base: SectionApiBase = SECTION_API.superAdmin): Promise<void> => {
    await adminRequest(`${base}/media`, { method: "DELETE", body: { section: key, urls } });
  },
};
