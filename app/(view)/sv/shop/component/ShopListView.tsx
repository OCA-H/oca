'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useContact } from '@/app/(view)/common/component/ContactProvider';
import { flyToCart } from '@/app/(view)/common/helper/cartBadge';
import { hasSizes, type ShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { useShop } from '../handler/ShopProvider';
import { money } from '../helper/shop.helper';
import { SHOP_CONTENT, SHOP_ROUTES } from '../content/shop.content';
import { ProductArt, ShopCrumb, ShopIcon, SizeSelect, usePageArrival } from './ShopParts';
import { SizeChartDialog } from './SizeChartDialog';
import { CardActionsSkeleton } from './ShopSkeletons';

/** One product card: its picture and name link to the product page; size and buttons buy from here. */
const ProductCard: React.FC<{ product: ShopProduct; onChart: (p: ShopProduct, size: string) => void }> = ({ product: p, onChart }) => {
  const router = useRouter();
  const { ready, addLine, setDirect } = useShop();
  const [size, setSize] = useState('');
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);

  const line = () => {
    if (hasSizes(p) && !size) {
      setSizeError(true);
      // The dropdown's button: its real <select> is hidden.
      document.querySelector<HTMLElement>(`[data-slug="${p.slug}"] .c-dropdown-trigger`)?.focus();
      return null;
    }
    return { slug: p.slug, size: hasSizes(p) ? size : '', qty: 1 };
  };

  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    const l = line();
    if (!l) return;
    addLine(l);
    setAdded(true);
    setTimeout(() => setAdded(false), 1700);
    // The product's picture flies into the header's cart; the member stays here.
    flyToCart(e.currentTarget.closest('.sp-card')?.querySelector('.sp-stage') ?? e.currentTarget);
  };

  const buy = () => {
    const l = line();
    if (!l) return;
    setDirect(l);
    router.push(SHOP_ROUTES.checkout);
  };

  return (
    <article className={`sp-card${p.soldOut ? ' is-so' : ''}`} data-slug={p.slug}>
      <Link className="sp-card-link" href={SHOP_ROUTES.product(p.slug)} aria-label={`${p.name}, ${money(p.price)}${p.soldOut ? ', sold out' : ''}`}>
        <div className="sp-stage">
          {p.soldOut && <span className="sp-so">Sold out</span>}
          <ProductArt product={p} />
        </div>
        <div className="sp-card-b">
          <h2 className="sp-card-n">{p.name}</h2>
          <span className="sp-card-p">{money(p.price)}</span>
        </div>
      </Link>
      <div className="sp-card-act">
        {p.soldOut ? (
          <p className="sp-sold">Sold out for now</p>
        ) : !ready ? (
          <CardActionsSkeleton sized={hasSizes(p)} />
        ) : (
          <>
            {hasSizes(p) && (
              <>
                <div className="sp-sizerow">
                  <span>Size</span>
                  <button type="button" className="sp-link" aria-haspopup="dialog" aria-label={`Size chart for ${p.name}`} onClick={() => onChart(p, size)}>
                    Size chart
                  </button>
                </div>
                <div className="sp-dd-wrap">
                  <SizeSelect
                    product={p}
                    value={size}
                    invalid={sizeError}
                    onChange={(v) => {
                      setSize(v);
                      setSizeError(false);
                    }}
                  />
                </div>
                {sizeError && (
                  <p className="sp-err" role="alert">
                    Please choose a size.
                  </p>
                )}
              </>
            )}
            <div className="sp-card-btns">
              <button type="button" className="btn btn-secondary btn-sm" onClick={add} disabled={!ready} aria-label={`Add ${p.name} to cart`}>
                {added ? 'Added ✓' : 'Add to cart'}
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={buy} disabled={!ready} aria-label={`Buy ${p.name} now`}>
                Buy now
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
};

export const ShopListView: React.FC = () => {
  const contact = useContact();
  const { products } = useShop();
  const heading = usePageArrival('Shop');
  const [chart, setChart] = useState<{ product: ShopProduct; size: string } | null>(null);

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', null]]} />
      <section className="page-hero sp-hero">
        <div className="wrap">
          <div>
            <span className="eyebrow">{SHOP_CONTENT.hero.eyebrow}</span>
            <h1 ref={heading} tabIndex={-1}>
              {SHOP_CONTENT.hero.title}
            </h1>
            <p className="lead">{SHOP_CONTENT.hero.lead}</p>
          </div>
        </div>
      </section>
      <section className="sp-sec">
        <div className="wrap">
          <div className="sp-grid">
            {products.map((p) => (
              <ProductCard key={p.slug} product={p} onChart={(product, size) => setChart({ product, size })} />
            ))}
          </div>
          {products.length === 0 && <p className="sp-sub">New merchandise is on its way. Please check back soon.</p>}
          <div className="sp-facts">
            <span>
              <ShopIcon name="truck" />
              {SHOP_CONTENT.facts.delivery}
            </span>
            <span>
              <ShopIcon name="lock" />
              {SHOP_CONTENT.facts.secure}
            </span>
            <span>
              <ShopIcon name="mail" />
              Questions? <a href={contact.mailto('OCA Shop')}>{contact.email}</a>
            </span>
          </div>
        </div>
      </section>
      {chart && <SizeChartDialog product={chart.product} size={chart.size} onClose={() => setChart(null)} />}
    </div>
  );
};

export default ShopListView;
