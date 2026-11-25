'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ROUTES } from '@/app/(view)/common/helper/routes';
import { CustomDropdown } from '@/app/(view)/common/component/CustomDropdown';
import { SHOP_SETTINGS, SHOP_SIZES, lineOption, type ShopLineInput, type ShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { CREST_MASK_SRC, productArtSvg } from '../helper/productArt';
import { calc, money, plural } from '../helper/shop.helper';
import { useShop } from '../handler/ShopProvider';

/* --------------------------------- icons --------------------------------- */

const ICONS = {
  truck: (
    <>
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4.2l3.3 3.3v2.7h-7.5z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="7" cy="17.5" r="1.9" fill="#fff" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="17" cy="17.5" r="1.9" fill="#fff" stroke="currentColor" strokeWidth="1.7" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </>
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="m4 7.5 8 6 8-6" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </>
  ),
  check: <path d="m5 12.5 4.6 4.6L19 7.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  bag: (
    <>
      <path d="M5 8h14l-1 12H6L5 8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </>
  ),
  cart: (
    <>
      <path d="M2 3h2.6l2.3 11.4a1.8 1.8 0 0 0 1.8 1.5h8.9a1.8 1.8 0 0 0 1.8-1.4L21 7H5.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="9.5" cy="20" r="1.4" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.5" cy="20" r="1.4" stroke="currentColor" strokeWidth="1.8" />
    </>
  ),
  box: (
    <>
      <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5v5.5M12 16.2v.3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
} as const;

export type ShopIconName = keyof typeof ICONS;

export const ShopIcon: React.FC<{ name: ShopIconName; size?: number }> = ({ name, size }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" {...(size && { width: size, height: size })}>
    {ICONS[name]}
  </svg>
);

/* ------------------------------ product art ------------------------------ */

/** The crest mask every drawing uses; rendered once by the shop layout. */
export const ShopArtDefs: React.FC = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
    <defs>
      <mask id="ocaM" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1" style={{ maskType: 'luminance' }}>
        <image href={CREST_MASK_SRC} x="0" y="0" width="1" height="1" preserveAspectRatio="none" />
      </mask>
    </defs>
  </svg>
);

/**
 * A product's picture: its photo (`image`, else its first uploaded one), or, with none, its drawing.
 * The drawing's SVG markup is built only from the product's own checked values (see productArt.ts),
 * so it is set as HTML rather than rebuilt as React elements.
 */
export const ProductArt: React.FC<{ product: Pick<ShopProduct, 'kind' | 'color' | 'crest' | 'images' | 'name'>; image?: string }> = ({ product, image }) => {
  const photo = image ?? product.images?.[0];
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="sp-photo" src={photo} alt="" loading="lazy" decoding="async" />;
  }
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: productArtSvg(product.kind, product.color, product.crest) }} />;
};

/* ------------------------------ page pieces ------------------------------ */

/** The breadcrumb: Home / Shop / ...; the last item is the current page. */
export const ShopCrumb: React.FC<{ items: [string, string | null][] }> = ({ items }) => {
  const all: [string, string | null][] = [['Home', ROUTES.HOME], ...items];
  return (
    <nav className="crumb" aria-label="Breadcrumb">
      <div className="wrap">
        {all.map(([label, href], i) => (
          <React.Fragment key={`${label}-${i}`}>
            {i > 0 && <span className="sep">/</span>}
            {href && i < all.length - 1 ? <Link href={href}>{label}</Link> : <span aria-current={i === all.length - 1 ? 'page' : undefined}>{label}</span>}
          </React.Fragment>
        ))}
      </div>
    </nav>
  );
};

const STEP_NAMES = ['Delivery details', 'Payment', 'Done'];

/** The three-step strip: Delivery details, Payment, Done. `current` past 3 shows every step done. */
export const CheckoutSteps: React.FC<{ current: number }> = ({ current }) => (
  <ol className="sp-steps" aria-label="Checkout steps">
    {STEP_NAMES.map((name, i) => {
      const n = i + 1;
      const k = n < current ? 'done' : n === current ? 'on' : '';
      return (
        <li key={name} className={k} aria-current={k === 'on' ? 'step' : undefined}>
          <span className="n">{k === 'done' ? <ShopIcon name="check" size={14} /> : n}</span>
          <span className="t">{name}</span>
        </li>
      );
    })}
  </ol>
);

/** The green "Delivery in about a week" note; with `mobile`, says who will be called. */
export const DeliveryNote: React.FC<{ mobile?: string }> = ({ mobile }) => (
  <div className="sp-note">
    <span className="sp-note-ic">
      <ShopIcon name="truck" />
    </span>
    <div>
      <b>{SHOP_SETTINGS.deliveryTitle}</b>
      <p>
        {mobile ? (
          <>
            A person from our team will contact you on <strong>{mobile}</strong> with delivery updates. You can expect your order to arrive within about a week.
          </>
        ) : (
          SHOP_SETTINGS.deliveryText
        )}
      </p>
    </div>
  </div>
);

/** The list of what is being bought, with the totals: used on the delivery details and payment steps. */
export const OrderSummary: React.FC<{
  lines: ShopLineInput[];
  change?: { label: string; href: string };
  plain?: boolean;
  withNote?: boolean;
}> = ({ lines, change, plain, withNote }) => {
  const { products } = useShop();
  const c = calc(lines, products);
  return (
    <div className={`sp-card-box${plain ? '' : ' sp-sum'}`}>
      <h2 style={plain ? { fontSize: 18 } : undefined}>
        Your order{c.count > 1 && <small className="sp-n">{plural(c.count, 'item', 'items')}</small>}
      </h2>
      <div className="sp-sum-list">
        {c.items.map((x) => (
          <div className="sp-sum-item" key={`${x.product.slug}-${x.size}`}>
            <div className="sp-thumb">
              <ProductArt product={x.product} />
            </div>
            <div className="sp-sum-t">
              <b>{x.product.name}</b>
              <span>
                {lineOption(x.product, x.size)} · Qty {x.qty}
              </span>
            </div>
            <span className="sp-sum-p">{money(x.total)}</span>
          </div>
        ))}
      </div>
      {change && (
        <p className="sp-sum-change">
          <Link className="sp-link" href={change.href}>
            {change.label}
          </Link>
        </p>
      )}
      <div className="sp-rows">
        <div>
          <span>Item total</span>
          <span>{money(c.sub)}</span>
        </div>
        <div>
          <span>Delivery</span>
          <span>{c.ship ? money(c.ship) : 'Included'}</span>
        </div>
        <div className="tot">
          <span>Total</span>
          <span>{money(c.total)}</span>
        </div>
      </div>
      {withNote && <DeliveryNote />}
    </div>
  );
};

/** A size dropdown for a sized product: the site's own dropdown, compact to fit a card or cart line. */
export const SizeSelect: React.FC<{
  product: ShopProduct;
  value: string;
  onChange: (size: string) => void;
  invalid?: boolean;
  /** Compact (the cart): no separate "Size" label, so the choice reads "Size M". */
  compact?: boolean;
}> = ({ product, value, onChange, invalid, compact }) => (
  <CustomDropdown
    className={`sp-dd${compact ? ' sp-dd-sm' : ''}${invalid ? ' is-invalid' : ''}`}
    value={value}
    onChange={onChange}
    // Compact: the button reads "Size L", the word muted and the size in full colour. The word rides in
    // the option's icon slot (shown before the value) and is hidden in the list, which shows just the sizes.
    options={compact ? SHOP_SIZES.map((s) => ({ value: s, label: s, icon: <span className="sp-dd-k">Size</span> })) : [...SHOP_SIZES]}
    placeholder="Select size"
    ariaLabel={`Size for ${product.name}`}
  />
);

/** Moves focus to the page's heading on arrival, as the design does, and sets the tab title. */
export function usePageArrival(title: string, ready = true) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!ready) return;
    document.title = `${title} – Old Columbans Association`;
    ref.current?.focus({ preventScroll: true });
  }, [title, ready]);
  return ref;
}

/* ------------------------------ header + toast ------------------------------ */

/** The small message at the bottom of the screen ("added to your cart", "removed · Undo"). */
export const ShopToast: React.FC = () => {
  const { toast, hideToast } = useShop();
  return (
    <div className={`sp-toast${toast ? ' on' : ''}`} role="status" aria-live="polite">
      {toast && (
        <>
          <span>{toast.text}</span>
          {toast.action &&
            (toast.action.href ? (
              <Link href={toast.action.href} onClick={hideToast}>
                {toast.action.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick?.();
                  hideToast();
                }}
              >
                {toast.action.label}
              </button>
            ))}
        </>
      )}
    </div>
  );
};
