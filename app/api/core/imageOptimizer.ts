import "server-only";
import sharp from "sharp";
import { IMMUTABLE_CACHE, type FileStorage } from "./storage";

// Shrinks uploaded photos before the public pages show them. Admins upload straight from a phone
// or camera (up to 10 MB, 4000+ px wide), and every visitor would otherwise download that original,
// even for a small tile: on Supabase every downloaded byte counts against the egress quota.
// A photo is resized to fit MAX_EDGE and re-encoded as WebP, which is typically 150-400 KB.

/** Longest side, in pixels, a stored photo keeps: sharp on a full-width hero or a lightbox. */
export const MAX_EDGE = 1920;
/** WebP quality: visually the same as the original for photos, at a fraction of the size. */
export const WEBP_QUALITY = 80;

/**
 * `bytes` as a WebP no larger than MAX_EDGE on its longest side, turned upright by its EXIF
 * orientation, without its metadata (camera, GPS). Null if that is no smaller than `bytes`, as
 * for a photo already small and compressed; keep the original then.
 */
export async function toOptimizedWebp(bytes: Uint8Array): Promise<Uint8Array | null> {
  const output = await sharp(bytes, { failOn: "none" })
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 5 })
    .toBuffer();
  return output.length < bytes.length ? new Uint8Array(output) : null;
}

/**
 * Replaces the uploaded photo `folder/name` in `store` with its optimised WebP, stored as
 * `folder/<same base name>.webp` and cached for good, and returns the name to use from now on.
 * The original is deleted unless it is kept as is (already as small as it gets). If the photo
 * cannot be read or re-encoded, the original stays and its name comes back: an upload never
 * fails because of this.
 */
export async function optimizeStoredImage(store: FileStorage, folder: string, name: string): Promise<string> {
  const path = `${folder}/${name}`;
  try {
    const file = await store.download(path);
    if (!file) return name;
    const optimized = await toOptimizedWebp(new Uint8Array(await new Response(file.body).arrayBuffer()));
    if (!optimized) return name;

    const webpName = name.replace(/\.[a-z0-9]+$/i, ".webp");
    await store.upload(`${folder}/${webpName}`, optimized, { contentType: "image/webp", upsert: true, cacheControl: IMMUTABLE_CACHE });
    if (webpName !== name) await store.remove([path]);
    return webpName;
  } catch (error) {
    console.error(`Could not optimise the photo "${path}"; keeping it as uploaded.`, error);
    return name;
  }
}
