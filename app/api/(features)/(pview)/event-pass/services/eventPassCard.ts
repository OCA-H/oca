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
 * so the plaque is retitled with the pass's own name: `area` (the printed title) is covered with a
 * text-free strip of the same plaque (`sampleX`, `sampleWidth`) stretched across it, and the name is
 * set in its place, centred on `cx`.
 */
interface TitlePlaque {
  area: { left: number; top: number; width: number; height: number };
  sampleX: number;
  sampleWidth: number;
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
    title: { area: { left: 168, top: 572, width: 704, height: 100 }, sampleX: 132, sampleWidth: 34, cx: 512, baseline: 662, maxWidth: 640, size: 110 },
    fields: {
      memberName: { x: 120, baseline: 814, maxWidth: 785, size: 30 },
      memberId: { x: 120, baseline: 896, maxWidth: 425, size: 25 },
      batch: { x: 638, baseline: 896, maxWidth: 267, size: 25 },
    },
  },
  "donor-couple": {
    file: "oca_annual_dinner_donor_couple_pass.png",
    title: { area: { left: 238, top: 612, width: 552, height: 82 }, sampleX: 184, sampleWidth: 44, cx: 512, baseline: 685, maxWidth: 520, size: 86 },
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
    const patch = await sharp(artwork)
      .extract({ left: title.sampleX, top: area.top, width: title.sampleWidth, height: area.height })
      .resize(area.width, area.height, { fit: "fill" })
      .blur(1.2)
      .toBuffer();
    layers.push({ input: patch, top: area.top, left: area.left });
    titlePath = centredPath(font, heading, title, INK);
  }

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${titlePath}${paths}</svg>`;
  layers.push({ input: Buffer.from(overlay), top: 0, left: 0 });
  return sharp(artwork).composite(layers).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
}
