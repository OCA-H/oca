import {
  SHOP_SETTINGS,
  SHOP_SIZES,
  findShopProduct,
  hasSizes,
  type ShopLineInput,
  type ShopProduct,
} from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import type { MemberShopOrder, ShopBuyer } from '../services/shop.service';

/** "₹1,099". */
export const money = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;

/** "1 item", "3 items". */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export interface PricedLine {
  product: ShopProduct;
  size: string;
  qty: number;
  total: number;
}

/** What the lines come to. Only for display: the server prices the order itself. */
export function calc(lines: ShopLineInput[], products: readonly ShopProduct[]) {
  const items: PricedLine[] = [];
  for (const line of lines) {
    const product = findShopProduct(products, line.slug);
    if (product) items.push({ product, size: line.size, qty: line.qty, total: product.price * line.qty });
  }
  const sub = items.reduce((n, x) => n + x.total, 0);
  const ship = items.length ? SHOP_SETTINGS.deliveryCharge : 0;
  return { items, sub, ship, total: sub + ship, count: items.reduce((n, x) => n + x.qty, 0) };
}

/** Drops lines whose product left the shop, sold out, or lost its size; caps quantities. */
export function tidyLines(raw: unknown, products: readonly ShopProduct[]): ShopLineInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((l): l is ShopLineInput => {
      const p = l && typeof l === 'object' ? findShopProduct(products, String((l as ShopLineInput).slug)) : null;
      if (!p || p.soldOut) return false;
      const { qty, size } = l as ShopLineInput;
      return Number.isInteger(qty) && qty >= 1 && (!hasSizes(p) || (SHOP_SIZES as readonly string[]).includes(size));
    })
    .map((l) => ({ slug: l.slug, size: l.size || '', qty: Math.min(l.qty, SHOP_SETTINGS.maxQty) }));
}

/** "+91 98100-12345" → "9810012345". */
export const normaliseMobile = (value: string) => value.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');

export type BuyerErrors = Partial<Record<keyof ShopBuyer, string>>;

/** The delivery form's rules: the same ones the server applies. */
export function validateBuyer(v: ShopBuyer): BuyerErrors {
  const e: BuyerErrors = {};
  if (v.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!/^[6-9]\d{9}$/.test(normaliseMobile(v.mobile))) e.mobile = 'Please enter a 10-digit mobile number.';
  if (v.a1.trim().length < 3) e.a1 = 'Please enter the house or flat number and street.';
  if (v.city.trim().length < 2) e.city = 'Please enter your city.';
  if (!v.state) e.state = 'Please choose your state.';
  if (!/^[1-9]\d{5}$/.test(v.pin.trim())) e.pin = 'Please enter a 6-digit PIN code.';
  return e;
}

/* ------------------------------ orders ------------------------------ */

export type OrderTone = 'ok' | 'go' | 'wait' | 'bad' | 'off';

/** One word for where an order is: its payment, then (once paid) its delivery. */
export function orderState(order: Pick<MemberShopOrder, 'status' | 'deliveryStatus' | 'refund'>): { label: string; tone: OrderTone } {
  switch (order.status) {
    case 'paid':
      if (order.deliveryStatus === 'cancelled') return { label: order.refund ? 'Cancelled · Refunded' : 'Cancelled', tone: 'off' };
      if (order.refund) return { label: 'Refunded', tone: 'off' };
      if (order.deliveryStatus === 'delivered') return { label: 'Delivered', tone: 'ok' };
      if (order.deliveryStatus === 'shipped') return { label: 'Shipped', tone: 'go' };
      return { label: 'Confirmed', tone: 'ok' };
    case 'pending':
      return { label: 'Awaiting payment', tone: 'wait' };
    case 'failed':
      return { label: 'Payment failed', tone: 'bad' };
    case 'cancelled':
      return { label: 'Payment cancelled', tone: 'off' };
    default:
      return { label: 'Closed', tone: 'off' };
  }
}

/** "25 Nov 2026". */
export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';

/** "25 Nov 2026, 4:05 pm". */
export const formatDateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
    : '';

/** CCAvenue's "Unified Payments" is what members know as UPI. */
export const formatPaymentMode = (mode: string | null) => (mode && mode !== 'null' ? (mode === 'Unified Payments' ? 'UPI' : mode) : null);

/** "Size M" or "325 ml". */
export const itemOption = (item: { size: string | null; unit: string | null }) => (item.size ? `Size ${item.size}` : item.unit ?? '');

/** The order's lines back as cart lines, for "Buy again" and "Try again": only what is still on sale. */
export const orderToLines = (order: MemberShopOrder, products: readonly ShopProduct[]): ShopLineInput[] =>
  tidyLines(order.items.map((item) => ({ slug: item.slug, size: item.size ?? '', qty: item.quantity })), products);
