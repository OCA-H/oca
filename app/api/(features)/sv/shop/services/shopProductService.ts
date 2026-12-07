import "server-only";
import crypto from "node:crypto";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { DB_FALLBACK_LIFE } from "@/app/api/core/cacheLifetimes";
import { HttpError, type FieldErrors } from "@/app/api/core/httpError";
import { publicStorage } from "@/app/api/core/storage";
import { optimizeStoredImage } from "@/app/api/core/imageOptimizer";
import { isUniqueViolation } from "@/app/api/core/baseRepository";
import { IMAGE_KINDS, assertUploadSize, detectUploadKind, wrongUploadKind, type FileKind, type UploadRules } from "@/app/api/core/fileUpload";
import {
  MAX_PRODUCT_IMAGES,
  SHOP_ART_KINDS,
  SIZE_CHART_NAMES,
  type ShopArtKind,
  type ShopProduct,
  type SizeChartName,
} from "../catalog/shopCatalog";
import { ShopProductRepository } from "../repository/shopProductRepository";
import type { NewShopProductRow, ShopProductRow } from "../schema/shopProductSchema";

/** Every cached read of the range carries this tag, so saving a product refreshes the shop. */
export const SHOP_PRODUCTS_TAG = "shop-products";

/** Product photos live in the public bucket under shop/products/<random name>, readable by anyone at a lasting address. */
const MEDIA_FOLDER = "shop/products";
/** The public address that serves them; see /api/shop/media. */
export const SHOP_MEDIA_URL = "/api/shop/media";
/** A name startImageUpload gives: 24 hex characters and an extension. */
const UPLOAD_NAME = /^[0-9a-f]{24}\.(jpg|png|webp)$/;
/** Uploads no product uses are kept this long (longer than a signed upload address lasts) before a save may delete them. */
const UNSAVED_UPLOAD_GRACE_MS = 3 * 60 * 60 * 1000;

/** Product photos: JPG, PNG or WebP, up to 10 MB. */
export const SHOP_IMAGE_RULES: UploadRules = { maxBytes: 10 * 1024 * 1024, kinds: IMAGE_KINDS, label: "photo" };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLOR = /^#[0-9a-f]{6}$/i;

/** "Crest Mug (Blue)" → "crest-mug-blue". */
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");

/** The file name in a /api/shop/media/<name> address, or null if it is not one of ours. */
const imageName = (url: string): string | null => {
  const name = url.startsWith(`${SHOP_MEDIA_URL}/`) ? url.slice(SHOP_MEDIA_URL.length + 1) : "";
  return UPLOAD_NAME.test(name) ? name : null;
};

/** A row as the shop pages use it. */
export const toShopProduct = (row: ShopProductRow): ShopProduct => ({
  slug: row.slug,
  name: row.name,
  price: row.price,
  kind: (SHOP_ART_KINDS as readonly string[]).includes(row.kind) ? (row.kind as ShopArtKind) : "tee",
  color: row.color,
  ...(row.crest === "gold" && { crest: "gold" as const }),
  ...(row.chart && (SIZE_CHART_NAMES as string[]).includes(row.chart) ? { chart: row.chart as SizeChartName } : row.unit ? { unit: row.unit } : {}),
  ...(row.soldOut && { soldOut: true }),
  short: row.short,
  about: row.about ?? [],
  care: row.care,
  // Never more than the limit in the shop, even for a product saved before the limit was lowered.
  images: (row.images ?? []).slice(0, MAX_PRODUCT_IMAGES),
});

/** A product as the admin console edits it. */
export interface AdminShopProduct extends ShopProduct {
  id: number;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const toAdminShopProduct = (row: ShopProductRow): AdminShopProduct => ({
  ...toShopProduct(row),
  // Keep the unit even on a sized product, so switching the chart off in the form brings it back.
  unit: row.unit ?? undefined,
  // Every saved photo, even past the limit, so the console can show them and ask for some to go.
  images: row.images ?? [],
  id: row.id,
  active: row.active,
  sortOrder: row.sortOrder,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/**
 * The products the shop shows, in order, cached until a product is saved. Returns none if the
 * database cannot be read, so the shop shows an empty range instead of failing.
 */
export async function getShopProducts(): Promise<ShopProduct[]> {
  "use cache";
  cacheTag(SHOP_PRODUCTS_TAG);
  // Kept until a product is saved in the console; no timer (see core/cacheLifetimes).
  cacheLife("max");
  try {
    return (await new ShopProductRepository().findActive()).map(toShopProduct);
  } catch (error) {
    console.error("Could not load the shop's products; the shop is showing none.", error);
    cacheLife(DB_FALLBACK_LIFE);
    return [];
  }
}

/** After a product changes: expire: 0 shows it on the next visit. */
export const refreshShopProducts = () => revalidateTag(SHOP_PRODUCTS_TAG, { expire: 0 });

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max + 1) : "");
/** Like text(), but keeps line breaks (care instructions). */
const longText = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max + 1) : "");

/** Checks the console's product form. `existing` is the product being edited, if any. */
function readProductInput(body: Record<string, unknown>, existing: ShopProductRow | null): Omit<NewShopProductRow, "id" | "createdAt" | "updatedAt"> {
  const fields: FieldErrors = {};

  const name = text(body.name, 120);
  if (name.length < 2) fields.name = "Please enter the product's name.";
  else if (name.length > 120) fields.name = "Please keep the name to 120 characters.";

  // The slug is the product's address and what carts and orders point at, so it is set once.
  let slug = existing?.slug ?? "";
  if (!existing) {
    slug = text(body.slug, 60).toLowerCase() || slugify(name);
    if (!slug) fields.slug = "Please enter a web address for the product.";
    else if (slug.length > 60 || !SLUG.test(slug)) fields.slug = "Use lowercase letters, numbers and dashes only, e.g. crest-mug.";
  }

  const price = Number(body.price);
  if (!Number.isInteger(price) || price < 1 || price > 1_000_000) fields.price = "Enter the price in whole rupees, between ₹1 and ₹10,00,000.";

  const short = text(body.short, 400);
  if (short.length < 10) fields.short = "Please write a line or two about the product (at least 10 characters).";
  else if (short.length > 400) fields.short = "Please keep this to 400 characters.";

  const aboutRaw = Array.isArray(body.about) ? body.about : [];
  const about = aboutRaw.map((a) => text(a, 160)).filter(Boolean);
  if (about.length > 10) fields.about = "Please list at most 10 points.";
  else if (about.some((a) => a.length > 160)) fields.about = "Please keep each point to 160 characters.";

  const care = longText(body.care, 600);
  if (care.length > 600) fields.care = "Please keep the care instructions to 600 characters.";

  const kind = text(body.kind, 20);
  if (!(SHOP_ART_KINDS as readonly string[]).includes(kind)) fields.kind = "Please choose a drawing.";

  const color = text(body.color, 7);
  if (!COLOR.test(color)) fields.color = "Choose a colour like #0F5E2D.";

  const chart = text(body.chart, 20);
  if (chart && !(SIZE_CHART_NAMES as string[]).includes(chart)) fields.chart = "Please choose a size chart, or One size.";
  const unit = text(body.unit, 60);
  if (unit.length > 60) fields.unit = "Please keep this to 60 characters.";

  const imagesRaw = Array.isArray(body.images) ? body.images : [];
  const images = [...new Set(imagesRaw.filter((u): u is string => typeof u === "string"))];
  if (images.length > MAX_PRODUCT_IMAGES) fields.images = `A product can have at most ${MAX_PRODUCT_IMAGES} photos.`;
  else if (images.some((u) => !imageName(u))) fields.images = "One of the photos is not an upload. Please remove it and upload it again.";

  const sortOrder = body.sortOrder === "" || body.sortOrder === undefined ? 0 : Number(body.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) fields.sortOrder = "Enter a whole number from 0 to 9999.";

  if (Object.keys(fields).length > 0) throw HttpError.badRequest("Some details need fixing.", fields);

  return {
    slug,
    name,
    price,
    short,
    about,
    care,
    images,
    kind,
    color: color.toUpperCase(),
    crest: body.crest === true ? "gold" : null,
    chart: chart || null,
    unit: unit || null,
    soldOut: body.soldOut === true,
    active: body.active !== false,
    sortOrder,
  };
}

export class ShopProductService {
  constructor(private readonly repository: ShopProductRepository) {}

  async list(): Promise<AdminShopProduct[]> {
    return (await this.repository.findAll()).map(toAdminShopProduct);
  }

  async get(id: number): Promise<AdminShopProduct> {
    return toAdminShopProduct(await this.find(id));
  }

  async create(body: Record<string, unknown>): Promise<AdminShopProduct> {
    const values = readProductInput(body, null);
    if (await this.repository.findBySlug(values.slug)) {
      throw HttpError.badRequest("Some details need fixing.", { slug: "Another product already uses this web address." });
    }
    let row: ShopProductRow;
    try {
      row = await this.repository.create(values);
    } catch (error) {
      if (isUniqueViolation(error, "shop_products_slug_unique")) {
        throw HttpError.badRequest("Some details need fixing.", { slug: "Another product already uses this web address." });
      }
      throw error;
    }
    refreshShopProducts();
    await this.pruneImages([]).catch((error) => console.error("Could not tidy shop photos:", error));
    return toAdminShopProduct(row);
  }

  async update(id: number, body: Record<string, unknown>): Promise<AdminShopProduct> {
    const existing = await this.find(id);
    const values = readProductInput(body, existing);
    const row = await this.repository.update(id, values);
    if (!row) throw HttpError.notFound("We could not find this product.");
    refreshShopProducts();
    // Photos taken off this product go now; the save stands even if storage cannot be tidied.
    const removed = (existing.images ?? []).filter((url) => !row.images.includes(url));
    await this.pruneImages(removed).catch((error) => console.error("Could not tidy shop photos:", error));
    return toAdminShopProduct(row);
  }

  /** Deletes a product and its photos. Orders keep their own copy of its name and price. */
  async delete(id: number): Promise<AdminShopProduct> {
    const row = await this.repository.delete(id);
    if (!row) throw HttpError.notFound("We could not find this product.");
    refreshShopProducts();
    await this.pruneImages(row.images ?? []).catch((error) => console.error("Could not tidy shop photos:", error));
    return toAdminShopProduct(row);
  }

  /**
   * Starts a photo upload: a new random name, and an address the browser sends the file to directly
   * (files this big cannot pass through our API on Vercel). The photo is kept once a product saved
   * with it; uploads never saved are deleted by a later save (see pruneImages).
   */
  async startImageUpload(kind: FileKind): Promise<{ uploadUrl: string; name: string; contentType: string }> {
    const name = `${crypto.randomBytes(12).toString("hex")}.${kind.extension}`;
    const uploadUrl = await publicStorage.createSignedUploadUrl(`${MEDIA_FOLDER}/${name}`);
    return { uploadUrl, name, contentType: kind.contentType };
  }

  /**
   * Checks an uploaded photo's real size and first bytes, shrinks it to a WebP (see imageOptimizer),
   * and returns its address, which may end in .webp whatever was uploaded. A bad file is deleted.
   */
  async finishImageUpload(name: string): Promise<{ url: string }> {
    if (!UPLOAD_NAME.test(name)) throw HttpError.badRequest("That upload is not one we started.");
    const extension = name.split(".").pop();
    const path = `${MEDIA_FOLDER}/${name}`;
    const head = await publicStorage.download(path, "bytes=0-15");
    if (!head) throw HttpError.badRequest("The photo did not finish uploading. Please try again.", { images: "Upload failed." });

    const bytes = new Uint8Array(await new Response(head.body).arrayBuffer());
    const total = head.contentRange?.match(/\/(\d+)$/)?.[1];
    try {
      assertUploadSize(total ? Number(total) : (head.size ?? bytes.length), "images", SHOP_IMAGE_RULES);
      if (detectUploadKind(bytes, "images", SHOP_IMAGE_RULES).extension !== extension) throw wrongUploadKind("images", SHOP_IMAGE_RULES);
    } catch (error) {
      await publicStorage.remove([path]).catch(() => {});
      throw error;
    }
    return { url: `${SHOP_MEDIA_URL}/${await optimizeStoredImage(publicStorage, MEDIA_FOLDER, name)}` };
  }

  /** The lasting public address of a product photo, or null if the name is not one of ours. It does not check that the file exists. */
  getImageUrl(name: string): string | null {
    if (!UPLOAD_NAME.test(name)) return null;
    return publicStorage.publicUrl(`${MEDIA_FOLDER}/${name}`);
  }

  /**
   * Deletes photos no product uses: the ones in `removed` straight away, and uploads never saved
   * once they are older than any upload still in progress could be.
   */
  private async pruneImages(removed: string[]): Promise<void> {
    const used = new Set((await this.repository.usedImages()).map(imageName).filter(Boolean));
    const gone = new Set(removed.map(imageName).filter(Boolean));
    const cutoff = Date.now() - UNSAVED_UPLOAD_GRACE_MS;
    const unused = (await publicStorage.listFiles(MEDIA_FOLDER)).filter(({ name, createdAt }) => {
      if (!UPLOAD_NAME.test(name) || used.has(name)) return false;
      return gone.has(name) || (createdAt !== null && createdAt.getTime() < cutoff);
    });
    await publicStorage.remove(unused.map(({ name }) => `${MEDIA_FOLDER}/${name}`));
  }

  private async find(id: number): Promise<ShopProductRow> {
    const row = Number.isInteger(id) && id > 0 ? await this.repository.findById(id) : null;
    if (!row) throw HttpError.notFound("We could not find this product.");
    return row;
  }
}
