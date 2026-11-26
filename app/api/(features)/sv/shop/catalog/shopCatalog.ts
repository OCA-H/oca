// The OCA shop's settings, size charts and product shape. The products themselves are in the
// database (shop_products), edited in the OCA admin console under Shop Products; the shop pages get
// them from the shop layout and the server prices every order from them: the browser only ever sends
// a product's slug, size and quantity.
//
// A product shows its uploaded photos; without any, a drawing made from `kind` and `color` (see the
// shop's ProductArt). No "server-only" here: the shop pages import it too, and nothing in it is secret.

/** Shop-wide settings. */
export const SHOP_SETTINGS = {
  /** Most of one item (product + size) in a single order. */
  maxQty: 10,
  /** Most different items (lines) in a single order. */
  maxLines: 20,
  /** Delivery charge in rupees per order. 0 means delivery is included in the price. */
  deliveryCharge: 0,
  deliveryTitle: "Delivery in about a week",
  deliveryText: "A person from our team will contact you with delivery updates.",
} as const;

export const SHOP_SIZES = ["S", "M", "L", "XL", "XXL"] as const;
export type ShopSize = (typeof SHOP_SIZES)[number];

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
] as const;

/** The drawings ProductArt knows. */
export const SHOP_ART_KINDS = ["tee", "polo", "hoodie", "cap", "tie", "tote", "mug", "bottle", "notebook", "cufflinks", "keychain"] as const;
export type ShopArtKind = (typeof SHOP_ART_KINDS)[number];

/** One row of a size chart, in inches (centimetres are worked out from these). */
export interface SizeChartRow {
  s: ShopSize;
  /** The chest the person has, which this size fits. */
  body: [number, number];
  /** The garment around the chest. */
  chest: number;
  /** Top of the shoulder to the hem. */
  len: number;
  /** Shoulder to shoulder. */
  sh: number;
  /** Sleeve length. */
  sl: number;
}

export interface SizeChart {
  title: string;
  fit: string;
  tip: string;
  sleeve: string;
  rows: SizeChartRow[];
}

/**
 * STANDARD ADULT SIZES, in INCHES. Replace the numbers with the real measurements when they arrive.
 * Each garment has its own chart because the fits differ; point a product at one with `chart`.
 */
export const SIZE_CHARTS = {
  polo: {
    title: "Columban Polo", fit: "Regular fit", tip: "True to size. Choose the size you normally wear.", sleeve: "Sleeve (short)",
    rows: [
      { s: "S", body: [36, 38], chest: 40, len: 27, sh: 17, sl: 8.5 },
      { s: "M", body: [38, 40], chest: 42, len: 28, sh: 18, sl: 9 },
      { s: "L", body: [40, 42], chest: 44, len: 29, sh: 19, sl: 9.5 },
      { s: "XL", body: [42, 44], chest: 46, len: 30, sh: 20, sl: 10 },
      { s: "XXL", body: [44, 46], chest: 48, len: 31, sh: 21, sl: 10.5 },
    ],
  },
  tee: {
    title: "Heritage Tee", fit: "Relaxed fit", tip: "Cut roomy. For a closer fit, choose one size smaller.", sleeve: "Sleeve (short)",
    rows: [
      { s: "S", body: [36, 38], chest: 42, len: 27, sh: 18, sl: 9 },
      { s: "M", body: [38, 40], chest: 44, len: 28, sh: 19, sl: 9.5 },
      { s: "L", body: [40, 42], chest: 46, len: 29, sh: 20, sl: 10 },
      { s: "XL", body: [42, 44], chest: 48, len: 30, sh: 21, sl: 10.5 },
      { s: "XXL", body: [44, 46], chest: 50, len: 31, sh: 22, sl: 11 },
    ],
  },
  hoodie: {
    title: "OCA Hoodie", fit: "Relaxed fit", tip: "Cut roomy, with space for a layer underneath. For a closer fit, choose one size smaller.", sleeve: "Sleeve (full)",
    rows: [
      { s: "S", body: [36, 38], chest: 43, len: 26, sh: 19, sl: 24 },
      { s: "M", body: [38, 40], chest: 45, len: 27, sh: 20, sl: 25 },
      { s: "L", body: [40, 42], chest: 47, len: 28, sh: 21, sl: 25.5 },
      { s: "XL", body: [42, 44], chest: 49, len: 29, sh: 22, sl: 26 },
      { s: "XXL", body: [44, 46], chest: 51, len: 30, sh: 23, sl: 26.5 },
    ],
  },
} satisfies Record<string, SizeChart>;

export type SizeChartName = keyof typeof SIZE_CHARTS;
export const SIZE_CHART_NAMES = Object.keys(SIZE_CHARTS) as SizeChartName[];

/** The most photos one product can have. */
export const MAX_PRODUCT_IMAGES = 5;

export interface ShopProduct {
  slug: string;
  name: string;
  /** Rupees, inclusive of everything; delivery is SHOP_SETTINGS.deliveryCharge. */
  price: number;
  kind: ShopArtKind;
  color: string;
  /** "gold" draws the crest as gold embroidery on dark colours. */
  crest?: "gold";
  /** Sold in SHOP_SIZES, with this size chart; otherwise one size, described by `unit`. */
  chart?: SizeChartName;
  unit?: string;
  soldOut?: boolean;
  short: string;
  about: string[];
  care: string;
  /** Uploaded photos (/api/shop/media/...), the main one first. None: the drawing is shown. */
  images: string[];
}

/** The product with this slug in `products`, or null. */
export const findShopProduct = (products: readonly ShopProduct[], slug: string): ShopProduct | null => products.find((p) => p.slug === slug) ?? null;

/** Whether the product is sold in sizes (and so needs one chosen). */
export const hasSizes = (product: ShopProduct): boolean => Boolean(product.chart);

/** What is being bought: the browser's cart line, and what the checkout API accepts. */
export interface ShopLineInput {
  slug: string;
  /** One of SHOP_SIZES for a sized product, "" otherwise. */
  size: string;
  qty: number;
}

/** "Size M", or the product's unit ("325 ml"). */
export const lineOption = (product: Pick<ShopProduct, "unit">, size: string | null | undefined): string =>
  size ? `Size ${size}` : product.unit ?? "";
