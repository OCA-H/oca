'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { flyToCart } from '@/app/(view)/common/helper/cartBadge';
import { SHOP_SETTINGS, SHOP_SIZES, SIZE_CHARTS, findShopProduct, hasSizes } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { useShop } from '../handler/ShopProvider';
import { money } from '../helper/shop.helper';
import { SHOP_ROUTES } from '../content/shop.content';
import { DeliveryNote, ProductArt, ShopCrumb, usePageArrival } from './ShopParts';
import { SizeChartDialog } from './SizeChartDialog';

export const ProductView: React.FC<{ slug: string }> = ({ slug }) => {
  const p = findShopProduct(slug);
  const router = useRouter();
  const { ready, addLine, setDirect } = useShop();
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const sizesRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const heading = usePageArrival(p?.name ?? 'Shop');

  if (!p) {
    return (
      <div className="sp-root">
        <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], ['Not found', null]]} />
        <section className="sp-sec">
          <div className="wrap">
            <h1 className="sp-h1" ref={heading} tabIndex={-1}>
              We could not find that product
            </h1>
            <p className="sp-sub">
              It may no longer be on sale.{' '}
              <Link className="sp-link" href={SHOP_ROUTES.shop}>
                See everything in the shop
              </Link>
            </p>
          </div>
        </section>
      </div>
    );
  }

  const sized = hasSizes(p);
  const chart = p.chart ? SIZE_CHARTS[p.chart] : null;

  const pick = (action: 'buy' | 'add') => {
    if (sized && !size) {
      setSizeError(true);
      sizesRef.current?.querySelector('input')?.focus();
      return;
    }
    const line = { slug: p.slug, size: sized ? size : '', qty };
    if (action === 'buy') {
      setDirect(line);
      router.push(SHOP_ROUTES.checkout);
      return;
    }
    addLine(line);
    setAdded(true);
    setTimeout(() => setAdded(false), 1700);
    // The product's picture flies into the header's cart; the member stays here.
    flyToCart(stageRef.current);
  };

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], [p.name, null]]} />
      <section className="sp-sec tight">
        <div className="wrap">
          <div className="sp-pdp">
            <div className="sp-stage" role="img" aria-label={p.name} ref={stageRef}>
              <ProductArt product={p} />
            </div>
            <div>
              <h1 ref={heading} tabIndex={-1}>
                {p.name}
              </h1>
              <p className="sp-price">{money(p.price)}</p>
              <p className="sp-short">{p.short}</p>

              {sized && chart ? (
                <fieldset className="sp-opt">
                  <legend>
                    <span>Size</span>
                    <button type="button" className="sp-link" aria-haspopup="dialog" onClick={() => setChartOpen(true)}>
                      Size chart
                    </button>
                  </legend>
                  <div className="sp-sizes" role="radiogroup" aria-label="Size" ref={sizesRef}>
                    {SHOP_SIZES.map((s) => (
                      <label className="sp-chip" key={s}>
                        <input
                          type="radio"
                          name="size"
                          value={s}
                          checked={size === s}
                          onChange={() => {
                            setSize(s);
                            setSizeError(false);
                          }}
                        />
                        <span>{s}</span>
                      </label>
                    ))}
                  </div>
                  <p className="sp-fitnote">
                    <b>{chart.fit}.</b> {chart.tip}
                  </p>
                  {sizeError && (
                    <p className="sp-err" role="alert">
                      Please choose a size.
                    </p>
                  )}
                </fieldset>
              ) : (
                p.unit && (
                  <div className="sp-opt">
                    <span className="sp-lbl">Size</span>
                    <span className="sp-unit">{p.unit}</span>
                  </div>
                )
              )}

              <div className="sp-opt">
                <span className="sp-lbl" id="spQL">
                  Quantity
                </span>
                <div className="sp-qty" role="group" aria-labelledby="spQL">
                  <button type="button" aria-label="Fewer" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                    −
                  </button>
                  <output aria-live="polite">{qty}</output>
                  <button type="button" aria-label="More" disabled={qty >= SHOP_SETTINGS.maxQty} onClick={() => setQty((q) => Math.min(SHOP_SETTINGS.maxQty, q + 1))}>
                    +
                  </button>
                </div>
              </div>

              {p.soldOut ? (
                <button type="button" className="btn btn-primary sp-buy" disabled>
                  Sold out for now
                </button>
              ) : (
                <>
                  <button type="button" className="btn btn-primary sp-buy" onClick={() => pick('buy')} disabled={!ready}>
                    Buy now – {money(p.price * qty)}
                  </button>
                  <button type="button" className="btn btn-secondary sp-buy" onClick={() => pick('add')} disabled={!ready}>
                    {added ? 'Added ✓' : 'Add to cart'}
                  </button>
                </>
              )}
              <DeliveryNote />

              <div className="sp-more">
                <h2>About this product</h2>
                <ul>
                  {p.about.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
                <p>
                  <b>Care.</b> {p.care}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      {chartOpen && <SizeChartDialog product={p} size={size} onClose={() => setChartOpen(false)} />}
    </div>
  );
};

export default ProductView;
