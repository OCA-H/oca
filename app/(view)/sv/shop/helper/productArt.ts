import type { ShopArtKind } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';

// OCA merchandise artwork: one parametric SVG per kind of product, with the crest (a luminance mask,
// #ocaM, drawn once by ShopArtDefs) tinted to suit the garment. Ported from the shop design. The
// output is built only from a product's kind (one of SHOP_ART_KINDS) and colour (#RRGGBB), both
// checked when an admin saves the product and checked again below, so it is safe to set as innerHTML. Ids inside a drawing come from its kind and colour, so the server and
// the browser draw the same markup, and two copies of one product share identical definitions.

const CREST_H = 0.9652; // crest height / width

function h2r(h: string): [number, number, number] {
  const v = h.replace('#', '');
  return [parseInt(v.substring(0, 2), 16), parseInt(v.substring(2, 4), 16), parseInt(v.substring(4, 6), 16)];
}
function r2h(c: number[]): string {
  return '#' + c.map((v) => ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2)).join('');
}
/** Lightens (p > 0) or darkens (p < 0) a colour by a fraction. */
function shade(h: string, p: number): string {
  const t = p < 0 ? 0 : 255;
  const a = Math.abs(p);
  return r2h(h2r(h).map((v) => v + (t - v) * a));
}
function lum(h: string): number {
  const c = h2r(h);
  return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
}
function crest(cx: number, cy: number, w: number, fill: string, op?: number): string {
  const hh = w * CREST_H;
  return `<rect x="${(cx - w / 2).toFixed(1)}" y="${(cy - hh / 2).toFixed(1)}" width="${w}" height="${hh.toFixed(1)}" fill="${fill}" mask="url(#ocaM)"${op ? ` opacity="${op}"` : ''}/>`;
}
function shadow(rx?: number): string {
  return `<ellipse cx="200" cy="376" rx="${rx || 128}" ry="11" fill="#0B3C1E" opacity=".13"/>`;
}
/** The crest ink: gold embroidery on dark garments, white print on dark, deep green on light. */
function ink(c: string, mode?: string): string {
  if (mode === 'gold') return lum(c) < 0.55 ? '#E4BE45' : '#0F5E2D';
  return lum(c) < 0.5 ? '#FFFFFF' : '#0F5E2D';
}

type Draw = (c: string, o: { crest?: string; accent?: string }, id: string) => string;

const K: Record<ShopArtKind, Draw> = {
  tee: (c, o) => {
    const d = shade(c, -0.2), x = ink(c, o.crest);
    return shadow() +
      `<path d="M132 92 L88 108 L36 160 L70 204 L104 182 L104 336 Q200 352 296 336 L296 182 L330 204 L364 160 L312 108 L268 92 Q200 128 132 92Z" fill="${c}"/>` +
      '<path d="M296 182 L296 336 Q250 344 200 346 L200 128 Q250 124 268 92 L312 108 L364 160 L330 204Z" fill="#000" opacity=".06"/>' +
      '<path d="M150 190 Q170 262 158 332" stroke="#000" stroke-opacity=".05" stroke-width="9" fill="none"/>' +
      `<path d="M132 92 Q200 130 268 92 L266 104 Q200 144 134 104Z" fill="${d}"/><path d="M134 94 Q200 126 266 94 Q200 112 134 94Z" fill="${shade(c, -0.42)}"/>` +
      `<path d="M70 204 L36 160 M330 204 L364 160" stroke="${d}" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M104 326 Q200 342 296 326" stroke="${d}" stroke-width="3" fill="none" opacity=".7"/>` + crest(200, 198, 84, x);
  },
  polo: (c, o) => {
    const d = shade(c, -0.2), l = shade(c, 0.1), x = ink(c, o.crest || 'gold');
    return shadow() +
      `<path d="M132 92 L90 108 L52 150 L82 188 L104 170 L104 336 Q200 352 296 336 L296 170 L318 188 L348 150 L310 108 L268 92 Q200 128 132 92Z" fill="${c}"/>` +
      '<path d="M296 170 L296 336 Q250 344 200 346 L200 128 Q250 124 268 92 L310 108 L348 150 L318 188Z" fill="#000" opacity=".06"/>' +
      `<path d="M82 188 L52 150 M318 188 L348 150" stroke="${d}" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M146 94 Q200 128 254 94 L226 106 L200 150 L174 106Z" fill="${shade(c, -0.45)}"/>` +
      `<path d="M132 92 L178 104 L200 152 L160 132Z" fill="${l}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M268 92 L222 104 L200 152 L240 132Z" fill="${l}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/>` +
      `<rect x="192" y="150" width="16" height="84" rx="2" fill="${l}" stroke="${d}" stroke-width="2"/><circle cx="200" cy="170" r="3.6" fill="${shade(c, -0.5)}"/><circle cx="200" cy="198" r="3.6" fill="${shade(c, -0.5)}"/>` +
      `<path d="M104 326 Q200 342 296 326" stroke="${d}" stroke-width="3" fill="none" opacity=".7"/>` + crest(146, 200, 46, x);
  },
  hoodie: (c, o) => {
    const d = shade(c, -0.2), x = ink(c, o.crest);
    return shadow(140) +
      `<path d="M132 108 Q118 36 200 32 Q282 36 268 108 Q200 148 132 108Z" fill="${shade(c, -0.08)}"/>` +
      `<path d="M96 138 Q200 160 304 138 L308 338 Q200 356 92 338Z" fill="${c}"/>` +
      `<path d="M100 132 L64 152 L42 304 L84 316 L102 204Z" fill="${c}"/><path d="M300 132 L336 152 L358 304 L316 316 L298 204Z" fill="${c}"/>` +
      '<path d="M300 132 L336 152 L358 304 L316 316 L298 204Z" fill="#000" opacity=".06"/><path d="M200 150 L308 138 L308 338 Q250 346 200 348Z" fill="#000" opacity=".05"/>' +
      `<path d="M42 304 L84 316 L82 338 L40 326Z M358 304 L316 316 L318 338 L360 326Z" fill="${d}"/>` +
      `<path d="M92 338 Q200 356 308 338 L308 354 Q200 372 92 354Z" fill="${d}"/>` +
      `<path d="M146 106 Q142 60 200 56 Q258 60 254 106 Q200 138 146 106Z" fill="${shade(c, -0.5)}"/>` +
      `<path d="M132 108 Q200 150 268 108" stroke="${shade(c, -0.28)}" stroke-width="4" fill="none"/>` +
      '<path d="M180 132 L176 196 M220 132 L224 196" stroke="#EDEBDD" stroke-width="4" stroke-linecap="round"/><circle cx="176" cy="199" r="4.5" fill="#C9A227"/><circle cx="224" cy="199" r="4.5" fill="#C9A227"/>' +
      `<path d="M138 276 L262 276 L278 340 L122 340Z" fill="${shade(c, -0.07)}" stroke="${d}" stroke-width="2.5" stroke-linejoin="round"/>` + crest(200, 238, 62, x);
  },
  cap: (c, o) => {
    const d = shade(c, -0.2), x = ink(c, o.crest || 'gold');
    return shadow(130) +
      `<path d="M86 244 C80 118 140 88 200 88 C260 88 320 118 314 244 Q200 278 86 244Z" fill="${c}"/>` +
      '<path d="M200 88 C260 88 320 118 314 244 Q260 268 200 261Z" fill="#000" opacity=".06"/>' +
      `<path d="M200 90 L200 261 M152 96 Q140 170 148 254 M248 96 Q260 170 252 254" stroke="${d}" stroke-width="2.4" fill="none" opacity=".8"/>` +
      `<circle cx="200" cy="88" r="8" fill="${d}"/>` +
      `<path d="M66 240 Q200 282 334 240 Q342 298 200 334 Q58 298 66 240Z" fill="${shade(c, -0.16)}"/>` +
      `<path d="M66 240 Q200 282 334 240" stroke="${shade(c, -0.4)}" stroke-width="6" fill="none" stroke-linecap="round"/>` +
      '<path d="M84 262 Q200 306 316 262" stroke="#fff" stroke-opacity=".18" stroke-width="3" fill="none" stroke-linecap="round"/>' + crest(200, 166, 78, x);
  },
  tie: (c, o, id) => {
    const d = shade(c, -0.25), acc = o.accent || '#D4AF37', u = `tie-${id}`, x = ink(c, 'gold');
    const bl = 'M182 94 L218 94 L254 322 L200 374 L146 322Z';
    let st = '';
    for (let i = 0; i < 9; i++) {
      st += `<rect x="60" y="${120 + i * 38}" width="290" height="11" fill="${acc}"/><rect x="60" y="${134 + i * 38}" width="290" height="4" fill="${shade(acc, 0.5)}" opacity=".55"/>`;
    }
    return shadow(90) +
      `<clipPath id="${u}"><path d="${bl}"/></clipPath>` +
      `<path d="M176 34 L224 34 L234 62 L220 94 L180 94 L166 62Z" fill="${shade(c, -0.1)}"/><path d="M176 34 L224 34 L234 62 L216 56 L200 70 L184 56 L166 62Z" fill="${d}" opacity=".55"/>` +
      `<path d="${bl}" fill="${c}"/><g clip-path="url(#${u})"><g transform="rotate(-32 200 240)">${st}</g></g>` +
      '<path d="M218 94 L254 322 L200 374 L200 94Z" fill="#000" opacity=".08"/>' + crest(200, 312, 38, x);
  },
  tote: (c, o) => {
    const d = shade(c, -0.2), x = ink(c, o.crest);
    return shadow(130) +
      `<path d="M146 140 C146 52 254 52 254 140" stroke="${d}" stroke-width="13" fill="none" stroke-linecap="round"/>` +
      `<path d="M92 128 L308 128 L324 352 L76 352Z" fill="${c}"/><path d="M200 128 L308 128 L324 352 L200 352Z" fill="#000" opacity=".05"/>` +
      `<path d="M92 128 L308 128" stroke="${d}" stroke-width="5"/><path d="M96 150 L304 150" stroke="${d}" stroke-width="2" stroke-dasharray="6 5" opacity=".7"/>` +
      crest(200, 238, 104, x) +
      `<text x="200" y="318" text-anchor="middle" font-family="Raleway,Inter,sans-serif" font-weight="800" font-size="15" letter-spacing="4" fill="${x}">OLD COLUMBANS</text>`;
  },
  mug: (c, o) => {
    const x = ink(c, o.crest);
    return shadow(120) +
      `<path d="M278 162 C346 150 346 300 276 300" stroke="${shade(c, -0.06)}" stroke-width="28" fill="none" stroke-linecap="round"/><path d="M278 162 C336 156 336 292 276 292" stroke="#fff" stroke-opacity=".18" stroke-width="5" fill="none"/>` +
      `<path d="M108 118 L108 322 Q108 350 136 350 L254 350 Q282 350 282 322 L282 118Z" fill="${c}"/><path d="M195 118 L282 118 L282 322 Q282 350 254 350 L195 350Z" fill="#000" opacity=".06"/>` +
      `<ellipse cx="195" cy="118" rx="87" ry="20" fill="${shade(c, -0.16)}"/><ellipse cx="195" cy="121" rx="78" ry="14.5" fill="${shade(c, -0.55)}"/>` +
      '<rect x="122" y="132" width="13" height="196" rx="6.5" fill="#fff" opacity=".2"/>' + crest(196, 240, 98, x);
  },
  bottle: (c, o) => {
    const d = shade(c, -0.2), x = ink(c, o.crest);
    return shadow(80) +
      `<rect x="168" y="32" width="64" height="32" rx="8" fill="${shade(c, -0.55)}"/><rect x="174" y="60" width="52" height="24" fill="${shade(c, -0.3)}"/>` +
      `<path d="M158 86 L242 86 Q264 86 264 110 L264 338 Q264 358 244 358 L156 358 Q136 358 136 338 L136 110 Q136 86 158 86Z" fill="${c}"/><path d="M200 86 L242 86 Q264 86 264 110 L264 338 Q264 358 244 358 L200 358Z" fill="#000" opacity=".07"/>` +
      `<rect x="150" y="102" width="12" height="238" rx="6" fill="#fff" opacity=".22"/><path d="M136 326 L264 326" stroke="${d}" stroke-width="3" opacity=".6"/>` +
      crest(200, 196, 84, x) +
      `<text x="200" y="272" text-anchor="middle" font-family="Raleway,Inter,sans-serif" font-weight="800" font-size="17" letter-spacing="5" fill="${x}">OCA</text>`;
  },
  notebook: (c) => {
    const d = shade(c, -0.22), x = ink(c, 'gold');
    return shadow(120) +
      '<path d="M304 54 L324 62 L324 352 L304 346Z" fill="#F2EFE2"/><path d="M308 60 L308 346 M313 62 L313 349 M318 64 L318 351" stroke="#D9D4C0" stroke-width="1.3"/>' +
      `<rect x="94" y="44" width="214" height="312" rx="10" fill="${c}"/><rect x="94" y="44" width="24" height="312" rx="10" fill="${d}"/><rect x="108" y="44" width="10" height="312" fill="${d}"/>` +
      `<rect x="268" y="44" width="15" height="312" fill="${shade(c, -0.4)}"/><rect x="127" y="56" width="3" height="288" fill="#fff" opacity=".1"/>` +
      crest(196, 168, 104, x) +
      `<text x="196" y="258" text-anchor="middle" font-family="Raleway,Inter,sans-serif" font-weight="800" font-size="13" letter-spacing="3.5" fill="${x}">OLD COLUMBANS</text><text x="196" y="277" text-anchor="middle" font-family="Raleway,Inter,sans-serif" font-weight="700" font-size="10.5" letter-spacing="5" fill="${x}" opacity=".85">ASSOCIATION</text>`;
  },
  cufflinks: (c, _o, id) => {
    const d = shade(c, -0.25), x = lum(c) > 0.62 ? '#0F5E2D' : '#0B3C1E', u = `cf-${id}`;
    const link = (cx: number) =>
      `<path d="M${cx} 246 L${cx} 304" stroke="${d}" stroke-width="8" stroke-linecap="round"/><rect x="${cx - 24}" y="298" width="48" height="12" rx="6" fill="${d}"/>` +
      `<circle cx="${cx}" cy="190" r="66" fill="${d}"/><circle cx="${cx}" cy="190" r="62" fill="url(#${u})"/><circle cx="${cx}" cy="190" r="50" fill="none" stroke="${shade(c, -0.2)}" stroke-width="2"/>` +
      crest(cx, 192, 62, x);
    return shadow(150) +
      `<defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, 0.35)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.15)}"/></linearGradient></defs>` +
      link(125) + link(275);
  },
  keychain: (c, _o, id) => {
    const d = shade(c, -0.25), x = lum(c) > 0.62 ? '#0F5E2D' : '#0B3C1E', u = `kc-${id}`;
    return shadow(80) +
      `<defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, 0.35)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.15)}"/></linearGradient></defs>` +
      '<circle cx="200" cy="64" r="32" fill="none" stroke="#8D979C" stroke-width="7"/><circle cx="200" cy="64" r="32" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-dasharray="40 160"/>' +
      '<rect x="190" y="92" width="20" height="30" rx="10" fill="none" stroke="#8D979C" stroke-width="6"/><rect x="190" y="116" width="20" height="30" rx="10" fill="none" stroke="#8D979C" stroke-width="6"/>' +
      `<path d="M122 154 L278 154 L278 278 Q278 336 200 370 Q122 336 122 278Z" fill="${d}"/><path d="M128 160 L272 160 L272 277 Q272 330 200 362 Q128 330 128 277Z" fill="url(#${u})"/>` +
      `<path d="M140 172 L260 172 L260 276 Q260 318 200 346 Q140 318 140 276Z" fill="none" stroke="${shade(c, -0.2)}" stroke-width="2"/>` + crest(200, 250, 92, x);
  },
};

/** The product drawn as an SVG string, for innerHTML. Empty for a kind this file does not know. */
export function productArtSvg(kind: ShopArtKind, color: string, crestMode?: string): string {
  const draw = Object.hasOwn(K, kind) ? K[kind] : undefined;
  if (!draw || !/^#[0-9a-f]{6}$/i.test(color)) return '';
  try {
    const body = draw(color, { crest: crestMode }, `${kind}-${color.replace('#', '')}`);
    return `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${body}</svg>`;
  } catch {
    return '';
  }
}

/** Where the crest's luminance mask is served from (extracted from the design). */
export const CREST_MASK_SRC = '/images/shop-crest-mask.png';
