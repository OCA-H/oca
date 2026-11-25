// The OCA shop's range, settings and size charts. Read by the shop pages (to show the products) and
// by the server (to price an order): the browser only ever sends a product's slug, size and
// quantity, and the amount charged is always worked out from this file.
//
// TO CHANGE THE RANGE: edit SHOP_PRODUCTS below (names, prices, text, sizes, sold out). The artwork
// is drawn from `kind` and `color` (see the shop's ProductArt); photos can replace it later.
// No "server-only" here: the shop pages import it too, and nothing in it is secret.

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
export type ShopArtKind = "tee" | "polo" | "hoodie" | "cap" | "tie" | "tote" | "mug" | "bottle" | "notebook" | "cufflinks" | "keychain";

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
}

/* SAMPLE CONTENT: replace with the real products. */
export const SHOP_PRODUCTS: ShopProduct[] = [
  {
    slug: "columban-polo", name: "Columban Polo", price: 1099, kind: "polo", color: "#0F5E2D", crest: "gold", chart: "polo",
    short: "A smart polo with the OCA crest embroidered on the chest. Made for the golf course, the dinner table and everything in between.",
    about: ["Soft cotton piqué, regular fit", "Crest embroidered on the left chest", "Easy to wash and wear"],
    care: "Machine wash cold with similar colours. Do not bleach. Iron on low heat, away from the embroidery.",
  },
  {
    slug: "heritage-tee", name: "Heritage Tee", price: 599, kind: "tee", color: "#0F5E2D", chart: "tee",
    short: "A relaxed round-neck tee with the crest printed on the chest. The one you will reach for every weekend.",
    about: ["Soft cotton jersey, relaxed fit", "Crest printed on the chest", "Pre-washed to keep its shape"],
    care: "Machine wash cold, inside out. Do not bleach. Tumble dry low.",
  },
  {
    slug: "oca-hoodie", name: "OCA Hoodie", price: 1799, kind: "hoodie", color: "#2E3432", chart: "hoodie",
    short: "A warm, heavyweight hoodie with a front pocket and the crest on the chest. Made for December mornings.",
    about: ["Brushed fleece lining, relaxed fit", "Crest printed on the chest", "Front pocket and drawstring hood"],
    care: "Machine wash cold, inside out. Do not bleach. Dry flat or tumble dry low.",
  },
  {
    slug: "crest-cap", name: "Crest Cap", price: 449, kind: "cap", color: "#0F5E2D", crest: "gold", unit: "Adjustable, fits most",
    short: "A classic six-panel cap with the crest embroidered on the front and an adjustable strap at the back.",
    about: ["Cotton twill, six panels", "Crest embroidered on the front", "Adjustable strap, fits most"],
    care: "Spot clean or hand wash. Do not machine wash. Air dry.",
  },
  {
    slug: "crest-mug", name: "Crest Mug", price: 399, kind: "mug", color: "#F4F4EF", unit: "325 ml",
    short: "A glossy ceramic mug with the crest on the side. Your desk deserves it.",
    about: ["Glazed ceramic, 325 ml", "Crest printed on the side", "Dishwasher and microwave safe"],
    care: "Dishwasher safe. Hand wash to keep the print bright for longer.",
  },
  {
    slug: "steel-bottle", name: "Steel Bottle", price: 749, kind: "bottle", color: "#0F5E2D", unit: "750 ml",
    short: "A matte steel bottle with the crest and OCA lettering. Good for the golf course and the long drive home.",
    about: ["Stainless steel, 750 ml", "Crest and OCA lettering on the front", "Leak-proof screw cap"],
    care: "Hand wash with warm soapy water. Not dishwasher safe.",
  },
  {
    slug: "everyday-tote", name: "Everyday Tote", price: 399, kind: "tote", color: "#EDE6D3", unit: "One size",
    short: "A sturdy canvas tote with the crest and “Old Columbans” printed on the front. Big enough for the gym kit or the groceries.",
    about: ["Heavy cotton canvas", "Crest and name printed on the front", "Long handles, fits over the shoulder"],
    care: "Hand wash cold. Dry in the shade.",
  },
  {
    slug: "oca-notebook", name: "OCA Notebook", price: 299, kind: "notebook", color: "#1B2A49", crest: "gold", unit: "A5", soldOut: true,
    short: "A hard-cover A5 notebook with a gold-foil crest and an elastic closure. For notes, plans and the odd speech.",
    about: ["A5, hard cover, 192 ruled pages", "Gold-foil crest on the cover", "Elastic closure and ribbon marker"],
    care: "Keep dry.",
  },
];

export const findShopProduct = (slug: string): ShopProduct | null => SHOP_PRODUCTS.find((p) => p.slug === slug) ?? null;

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
