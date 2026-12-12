// Moves the files the public pages show into the public storage bucket, shrinking photos on the way.
//
//   npm run media:public -- --dry-run                     (development: only report what it would do)
//   npm run media:public                                  (development)
//   NODE_ENV=production npm run media:public -- --dry-run
//   NODE_ENV=production npm run media:public              (the live site)
//   NODE_ENV=production npm run media:public -- --delete-private   (afterwards: tidy the old copies)
//
// Section files (site/...) and shop photos (shop/products/...) used to sit in the private bucket and
// were served through signed addresses that changed daily, so browsers downloaded them again and
// again, every time counting against Supabase's egress quota. The app now reads them from the public
// bucket (see app/api/core/storage.ts). This copies each one there, in this environment's folder
// (STORAGE_ROOT), cached for good:
// - a photo (JPG, PNG or WebP) is resized to fit 1920 px and re-encoded as WebP, the same as new
//   uploads (app/api/core/imageOptimizer.ts), and the site content and shop products that use it
//   are pointed at the .webp. The original is copied too, so pages cached before the switch keep
//   working; a later save of that section deletes it as unused. The WebP is also put in the private
//   bucket, so a deployment still on the old code (which signs addresses there) shows it too: the
//   script can run before or after the deploy.
// - anything else (videos, PDFs, recordings) is copied as it is.
// It can be run again safely: files are overwritten with the same content. The private bucket is
// left alone unless --delete-private is given, which deletes the copies moved out of it (run that
// once the site is deployed and showing everything).
// Uses .env (development) by default; NODE_ENV=production for the live site, as with db:migrate.

import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import pg from "pg";
import sharp from "sharp";

const isProduction = process.env.NODE_ENV === "production";
const { loadedEnvFiles } = nextEnv.loadEnvConfig(process.cwd(), !isProduction, { info() {}, error: console.error });
console.log(`Using ${isProduction ? "PRODUCTION" : "development"} settings from: ${loadedEnvFiles.map((f) => f.path).join(", ") || "the environment"}`);

const { values: args } = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    "delete-private": { type: "boolean", default: false },
  },
});
const dryRun = args["dry-run"];

/** Same settings as app/api/core/imageOptimizer.ts. */
const MAX_EDGE = 1920;
const WEBP_QUALITY = 80;
const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
/** Names the app gives uploads: 24 hex characters and an extension. Only these are photos to convert. */
const UPLOAD_PHOTO = /^[0-9a-f]{24}\.(jpg|png|webp)$/;
/** The folders to move, and the address prefix the app stores for a file in each. */
const FOLDERS = [
  { folder: "site", url: "/api/site/media" },
  { folder: "shop/products", url: "/api/shop/media" },
];

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) fail("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see .env.example).");
const privateBucket = process.env.STORAGE_BUCKET || "oldcolumbans";
const publicBucket = process.env.PUBLIC_STORAGE_BUCKET || `${privateBucket}-public`;
const root = process.env.STORAGE_ROOT || (isProduction ? "production" : "dev");
if (privateBucket === publicBucket) fail("PUBLIC_STORAGE_BUCKET must differ from STORAGE_BUCKET.");

const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

async function storage(path, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("apikey", serviceKey);
  if (serviceKey.startsWith("eyJ")) headers.set("Authorization", `Bearer ${serviceKey}`);
  const res = await fetch(`${supabaseUrl}/storage/v1${path}`, { ...init, headers });
  if (res.status === 402) fail(`Supabase refused the request (402): ${await res.text()}\n  The project is restricted; upgrade the plan or wait for the next billing cycle, then run this again.`);
  return res;
}

async function check(res, action) {
  if (!res.ok) fail(`${action} failed (${res.status}): ${await res.text()}`);
  return res;
}

/** Creates the public bucket, or makes an existing one public. */
async function ensurePublicBucket() {
  const found = await storage(`/bucket/${encodeURIComponent(publicBucket)}`);
  if (found.ok) {
    const bucket = await found.json();
    if (bucket.public) return console.log(`Public bucket "${publicBucket}" is ready.`);
    if (dryRun) return console.log(`Would make bucket "${publicBucket}" public.`);
    await check(
      await storage(`/bucket/${encodeURIComponent(publicBucket)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ public: true }),
      }),
      `make bucket "${publicBucket}" public`
    );
    return console.log(`Made bucket "${publicBucket}" public.`);
  }
  if (dryRun) return console.log(`Would create public bucket "${publicBucket}".`);
  await check(
    await storage("/bucket", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: publicBucket, name: publicBucket, public: true }),
    }),
    `create bucket "${publicBucket}"`
  );
  console.log(`Created public bucket "${publicBucket}".`);
}

/** Every file under `prefix/` in the private bucket, at any depth, as { key, size }. */
async function listAll(prefix, found = []) {
  for (let offset = 0; ; offset += 1000) {
    const res = await check(
      await storage(`/object/list/${encodeURIComponent(privateBucket)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefix: `${prefix}/`, limit: 1000, offset }),
      }),
      `list "${prefix}"`
    );
    const items = await res.json();
    for (const item of items) {
      // Sub-folders come back with a null id.
      if (item.id === null) await listAll(`${prefix}/${item.name}`, found);
      else found.push({ key: `${prefix}/${item.name}`, size: item.metadata?.size ?? 0 });
    }
    if (items.length < 1000) return found;
  }
}

async function download(key) {
  const res = await check(await storage(`/object/authenticated/${encodeURIComponent(privateBucket)}/${encodePath(key)}`), `download "${key}"`);
  return { bytes: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get("content-type") || "application/octet-stream" };
}

async function upload(key, bytes, contentType, bucket = publicBucket) {
  await check(
    await storage(`/object/${encodeURIComponent(bucket)}/${encodePath(key)}`, {
      method: "POST",
      headers: { "Content-Type": contentType, "x-upsert": "true", "cache-control": IMMUTABLE_CACHE },
      body: new Blob([bytes]),
    }),
    `upload "${key}"`
  );
}

/** The photo as an optimised WebP, or null if that is no smaller. */
async function optimize(bytes) {
  const output = await sharp(bytes, { failOn: "none" })
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY, effort: 5 })
    .toBuffer();
  return output.length < bytes.length ? new Uint8Array(output) : null;
}

/** `value` with every string found in `renames` swapped for its new value, at any depth. */
function renameDeep(value, renames) {
  if (typeof value === "string") return renames.get(value) ?? value;
  if (Array.isArray(value)) return value.map((v) => renameDeep(v, renames));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renameDeep(v, renames)]));
  return value;
}

// ---------------------------------------------------------------------------------------------

console.log(`Moving ${root}/{${FOLDERS.map((f) => f.folder).join(",")}} from "${privateBucket}" to public "${publicBucket}"${dryRun ? " (dry run)" : ""}.\n`);
await ensurePublicBucket();

/** Old app address → new app address, for photos that became .webp. */
const renames = new Map();
const moved = [];
let before = 0;
let after = 0;

for (const { folder, url } of FOLDERS) {
  const files = await listAll(`${root}/${folder}`);
  console.log(`\n${folder}: ${files.length} file(s)`);
  for (const { key, size } of files) {
    const relative = key.slice(`${root}/${folder}/`.length);
    const name = relative.split("/").pop();
    before += size;
    if (dryRun) {
      console.log(`  ${relative.padEnd(56)} ${mb(size).padStart(10)}${UPLOAD_PHOTO.test(name) ? "  → would shrink to WebP" : ""}`);
      continue;
    }

    const { bytes, contentType } = await download(key);
    let note = "copied";
    let kept = bytes.length;
    if (UPLOAD_PHOTO.test(name)) {
      const webp = await optimize(bytes).catch((error) => (console.error(`  ! could not convert ${relative}:`, error.message), null));
      if (webp) {
        const webpKey = key.replace(/\.[a-z0-9]+$/i, ".webp");
        await upload(webpKey, webp, "image/webp");
        // For the old code, until the deploy (see the top of this file).
        if (webpKey !== key) {
          await upload(webpKey, webp, "image/webp", privateBucket);
          moved.push(webpKey);
        }
        kept = webp.length;
        note = `→ ${mb(webp.length)} WebP`;
        if (webpKey !== key) {
          // The original too, so pages cached before the switch still find it.
          await upload(key, bytes, contentType);
          renames.set(`${url}/${relative}`, `${url}/${relative.replace(/\.[a-z0-9]+$/i, ".webp")}`);
        }
      } else {
        await upload(key, bytes, contentType);
        note = "already small, copied";
      }
    } else {
      await upload(key, bytes, contentType);
    }
    after += kept;
    moved.push(key);
    console.log(`  ${relative.padEnd(56)} ${mb(bytes.length).padStart(10)}  ${note}`);
  }
}

console.log(`\nTotal: ${mb(before)}${dryRun ? "" : ` → ${mb(after)} served from now on`}.`);
if (dryRun) {
  console.log("\nDry run: nothing was changed. Run again without --dry-run to move the files.\n");
  process.exit(0);
}

// Point the saved content at the WebP files.
const ssl = process.env.DB_SSL === "true" ? "?sslmode=require&uselibpqcompat=true" : "";
const db = new pg.Client({
  connectionString: `postgres://${encodeURIComponent(process.env.DB_USER)}:${encodeURIComponent(process.env.DB_PASSWORD)}@${process.env.DB_HOST}:${process.env.DB_PORT}/${encodeURIComponent(process.env.DB_NAME)}${ssl}`,
});
await db.connect();
try {
  await db.query("BEGIN");
  let changedSections = 0;
  for (const row of (await db.query("SELECT key, data FROM site_content")).rows) {
    const data = renameDeep(row.data, renames);
    if (JSON.stringify(data) === JSON.stringify(row.data)) continue;
    await db.query("UPDATE site_content SET data = $1 WHERE key = $2", [JSON.stringify(data), row.key]);
    changedSections++;
    console.log(`Updated section ${row.key}`);
  }
  let changedProducts = 0;
  const hasShop = (await db.query("SELECT to_regclass('public.shop_products') AS t")).rows[0].t;
  if (hasShop) {
    for (const row of (await db.query("SELECT id, images FROM shop_products")).rows) {
      const images = renameDeep(row.images, renames);
      if (JSON.stringify(images) === JSON.stringify(row.images)) continue;
      await db.query("UPDATE shop_products SET images = $1 WHERE id = $2", [JSON.stringify(images), row.id]);
      changedProducts++;
    }
  }
  await db.query("COMMIT");
  console.log(`\nDatabase: ${changedSections} section(s) and ${changedProducts} product(s) now use the WebP photos.`);
} catch (error) {
  await db.query("ROLLBACK").catch(() => {});
  fail(`Could not update the database (files were copied; run again to retry): ${error.message}`);
} finally {
  await db.end();
}

if (args["delete-private"] && moved.length > 0) {
  for (let i = 0; i < moved.length; i += 100) {
    await check(
      await storage(`/object/${encodeURIComponent(privateBucket)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: moved.slice(i, i + 100) }),
      }),
      "delete the private copies"
    );
  }
  console.log(`Deleted ${moved.length} file(s) from the private bucket.`);
}

console.log("\n✓ Done. Deploy the app (or save any section in the admin panel) so the pages pick up the new addresses.\n");
