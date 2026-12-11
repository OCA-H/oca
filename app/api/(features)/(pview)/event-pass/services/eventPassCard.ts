import "server-only";
import path from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import { type FieldBox, centredPath, fieldPath, loadCardFont } from "@/app/api/core/cardText";
import { themeColors } from "@/template/theme/colors";

// Writes the member's details onto the event's pass artwork in public/images/passes, giving
// the digital pass that is emailed after payment. The artwork is 1024×1536; each field below is
// placed on the blank line printed beside or under its label, in the font and way core/cardText
// sets text. Long names are shrunk to fit their line, and a detail we do not have (no spouse name,
// no batch on record) is written as "NA". On the golf cards each label has a full-width line of
// its own under it, so the detail is written on that line, starting at the label's left edge.

export type PassCardDesign = "golden" | "donor" | "donor-couple" | "golf-single" | "golf-couple";

export interface PassCardDetails {
  memberName: string;
  spouseName?: string | null;
  memberId: string;
  batch?: string | null;
  /** The pass's name for the title plaque, e.g. "Early Bird". Only the donor cards use it. */
  passTitle?: string | null;
}

type PassCardField = Exclude<keyof PassCardDetails, "passTitle">;

/**
 * The donor cards print "DONOR PASS" on a gold plaque. Every dinner pass but the Golden one uses them,
 * so the plaque is retitled with the pass's own name: inside `area` the printed letters are lifted off
 * the gold (see cleanPlaque) and the name is set in their place, centred on `cx`.
 */
interface TitlePlaque {
  /** Inside the plaque's inner border, around the printed title. */
  area: { left: number; top: number; width: number; height: number };
  cx: number;
  baseline: number;
  maxWidth: number;
  size: number;
}

const PASS_DIR = path.join(process.cwd(), "public/images/passes");
const INK = themeColors.brand.darkest;
/** Written on a line whose detail we do not have. */
export const PASS_CARD_MISSING = "NA";
const WIDTH = 1024;
const HEIGHT = 1536;

const DESIGNS: Record<PassCardDesign, { file: string; fields: Partial<Record<PassCardField, FieldBox>>; title?: TitlePlaque }> = {
  golden: {
    file: "oca_annual_dinner_golden_pass.png",
    fields: {
      memberName: { x: 374, baseline: 761, maxWidth: 566, size: 28 },
      spouseName: { x: 308, baseline: 810, maxWidth: 632, size: 28 },
      memberId: { x: 374, baseline: 862, maxWidth: 238, size: 26 },
      batch: { x: 764, baseline: 862, maxWidth: 176, size: 26 },
    },
  },
  donor: {
    file: "oca_annual_dinner_donor_pass.png",
    title: { area: { left: 165, top: 570, width: 710, height: 114 }, cx: 512, baseline: 661, maxWidth: 660, size: 102 },
    fields: {
      memberName: { x: 120, baseline: 814, maxWidth: 785, size: 30 },
      memberId: { x: 120, baseline: 896, maxWidth: 425, size: 25 },
      batch: { x: 638, baseline: 896, maxWidth: 267, size: 25 },
    },
  },
  "donor-couple": {
    file: "oca_annual_dinner_donor_couple_pass.png",
    title: { area: { left: 215, top: 606, width: 600, height: 90 }, cx: 512, baseline: 685, maxWidth: 530, size: 85 },
    fields: {
      memberName: { x: 400, baseline: 789, maxWidth: 500, size: 26 },
      spouseName: { x: 334, baseline: 857, maxWidth: 566, size: 26 },
      memberId: { x: 402, baseline: 924, maxWidth: 160, size: 24 },
      batch: { x: 730, baseline: 924, maxWidth: 170, size: 24 },
    },
  },
  "golf-single": {
    file: "OCA_Annual_Golf_Single_Pass_2026.png",
    fields: {
      memberName: { x: 62, baseline: 695, maxWidth: 900, size: 30 },
      memberId: { x: 62, baseline: 814, maxWidth: 900, size: 30 },
      batch: { x: 62, baseline: 934, maxWidth: 900, size: 30 },
    },
  },
  "golf-couple": {
    file: "OCA_Annual_Golf_Couple_Pass_2026.png",
    fields: {
      memberName: { x: 62, baseline: 682, maxWidth: 900, size: 28 },
      spouseName: { x: 62, baseline: 783, maxWidth: 900, size: 28 },
      memberId: { x: 62, baseline: 883, maxWidth: 900, size: 28 },
      batch: { x: 62, baseline: 975, maxWidth: 900, size: 28 },
    },
  },
};

/**
 * A golf pass has the golf card, for one or for a couple. At the dinner the Golden Pass has its own
 * card, and every other pass is a Donor Pass, for one or for a couple.
 */
export const passCardDesign = (pass: { eventName: string; passId: string; includesSpouse: boolean; name?: string | null }): PassCardDesign => {
  if (pass.eventName === "golf-tournament") return pass.includesSpouse ? "golf-couple" : "golf-single";
  // Copies made in the admin panel ("golden-copy", "golden-copy-2") keep the Golden card.
  if (pass.passId === "golden" || pass.passId.startsWith("golden-")) return "golden";
  // A pass named for a couple ("Regular couple", "Early Bird · With spouse") gets the couple card even
  // when it was copied from a single pass and its spouse option was never switched on.
  const forCouple = pass.includesSpouse || /\b(couple|spouse)\b/i.test(pass.name ?? "");
  return forCouple ? "donor-couple" : "donor";
};

/** The pass with the member's details written in, as a JPEG ready to attach to an email. */
/**
 * The plaque inside `area` with its printed title taken off: each dark letter pixel (and a 2px rim, for
 * the letters' soft edges) is filled from the gold either side of it on the same row, so the plaque keeps
 * its own light and border; the filled pixels are then softened against the rows above and below, with a
 * faint grain so they read as the same foil. The artwork never changes, so each card's plaque is made once.
 */
const cleanPlaques = new Map<string, Promise<Buffer>>();
const cleanPlaque = (artwork: string, area: TitlePlaque["area"]) => {
  const key = `${artwork}:${area.left},${area.top}`;
  let plaque = cleanPlaques.get(key);
  if (!plaque) {
    plaque = (async () => {
      const { data, info } = await sharp(artwork).extract(area).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const { width: w, height: h } = info;
      const at = (x: number, y: number) => (y * w + x) * 3;
      const dark = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) dark[i] = 0.3 * data[i * 3] + 0.59 * data[i * 3 + 1] + 0.11 * data[i * 3 + 2] < 110 ? 1 : 0;
      const mask = new Uint8Array(w * h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (dark[y * w + x])
            for (let dy = -2; dy <= 2; dy++)
              for (let dx = -2; dx <= 2; dx++) {
                const yy = y + dy, xx = x + dx;
                if (yy >= 0 && yy < h && xx >= 0 && xx < w) mask[yy * w + xx] = 1;
              }
      const out = Buffer.from(data);
      for (let y = 0; y < h; y++) {
        let x = 0;
        while (x < w) {
          if (!mask[y * w + x]) { x++; continue; }
          const start = x;
          while (x < w && mask[y * w + x]) x++;
          const left = start > 0 ? start - 1 : x < w ? x : start;
          const right = x < w ? x : left;
          for (let xx = start; xx < x; xx++) {
            const t = right === left ? 0 : (xx - left) / (right - left);
            for (let c = 0; c < 3; c++) out[at(xx, y) + c] = data[at(left, y) + c] * (1 - t) + data[at(right, y) + c] * t;
          }
        }
      }
      // Soften the fill across rows, then add a little grain.
      const filled = Buffer.from(out);
      let seed = 7;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!mask[y * w + x]) continue;
          const grain = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 10;
          for (let c = 0; c < 3; c++) {
            let sum = 0, n = 0;
            for (let dy = -3; dy <= 3; dy++) {
              const yy = y + dy;
              if (yy >= 0 && yy < h) { sum += filled[at(x, yy) + c]; n++; }
            }
            out[at(x, y) + c] = Math.max(0, Math.min(255, sum / n + grain));
          }
        }
      return sharp(out, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
    })();
    cleanPlaques.set(key, plaque);
  }
  return plaque;
};

/** "Early Bird" -> "EARLY BIRD PASS"; a name that already says pass ("Donor Pass #3") is kept as it is. */
export const passCardTitle = (name: string): string => {
  const title = name.trim().toUpperCase();
  return /\bPASS\b/.test(title) ? title : `${title} PASS`;
};

export async function renderPassCard(design: PassCardDesign, details: PassCardDetails): Promise<Buffer> {
  const { file, fields, title } = DESIGNS[design];
  const artwork = path.join(PASS_DIR, file);
  const font = await loadCardFont("playfair");
  const paths = (Object.entries(fields) as Array<[PassCardField, FieldBox]>)
    .map(([field, box]) => fieldPath(font, details[field]?.trim() || PASS_CARD_MISSING, box, INK))
    .join("");

  const layers: OverlayOptions[] = [];
  let titlePath = "";
  const heading = details.passTitle?.trim() ? passCardTitle(details.passTitle) : null;
  if (title && heading && heading !== "DONOR PASS") {
    const { area } = title;
    layers.push({ input: await cleanPlaque(artwork, area), top: area.top, left: area.left });
    // Set like the printed title: dark green, with a soft shadow below so it sits on the foil.
    const name = centredPath(font, heading, title, INK);
    titlePath =
      `<defs><filter id="lift" x="-5%" y="-20%" width="110%" height="140%">` +
      `<feGaussianBlur in="SourceAlpha" stdDeviation="1.6"/><feOffset dx="1" dy="2.5" result="s"/>` +
      `<feComponentTransfer><feFuncA type="linear" slope="0.45"/></feComponentTransfer>` +
      `<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` +
      `<g filter="url(#lift)">${name}</g>`;
  }

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${titlePath}${paths}</svg>`;
  layers.push({ input: Buffer.from(overlay), top: 0, left: 0 });
  return sharp(artwork).composite(layers).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
