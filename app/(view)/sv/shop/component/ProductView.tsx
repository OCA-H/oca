'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { flyToCart } from '@/app/(view)/common/helper/cartBadge';
import { SHOP_SETTINGS, SHOP_SIZES, SIZE_CHARTS, hasSizes, type ShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { useShop } from '../handler/ShopProvider';
import { money } from '../helper/shop.helper';
import { SHOP_ROUTES } from '../content/shop.content';
import { DeliveryNote, ProductArt, ShopCrumb, usePageArrival } from './ShopParts';
import { SizeChartDialog } from './SizeChartDialog';

/** How long each photo shows before the carousel slides on by itself. */
const AUTO_SLIDE_MS = 4000;

/**
 * The product's photos as a carousel that slides on by itself every few seconds, looping. It pauses
 * while the pointer is over it, while it has focus, while a finger is on it and while the tab is
 * hidden, and stops for good once the member picks a photo (swipe, thumbnail or keys). It never
 * moves on its own for people who ask their device for reduced motion. Sliding is the browser's own
 * scroll snapping, so a swipe follows the finger. A product with one photo or none shows it plainly.
 */
const ProductGallery: React.FC<{ product: ShopProduct; stageRef: React.RefObject<HTMLDivElement | null> }> = ({ product: p, stageRef }) => {
  const [photo, setPhoto] = useState(0);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  /** True while the carousel is sliding itself, so that scroll is not taken for a swipe. */
  const autoMoving = useRef(false);
  const count = p.images.length;

  useEffect(() => {
    if (count < 2 || held || stopped) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      const el = track.current;
      if (!el || document.hidden) return;
      const next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % count;
      autoMoving.current = true;
      el.scrollTo({ left: next * el.clientWidth, behavior: 'smooth' });
      setPhoto(next);
      setTimeout(() => (autoMoving.current = false), 900);
    }, AUTO_SLIDE_MS);
    return () => clearInterval(timer);
  }, [count, held, stopped]);

  if (count < 2) {
    return (
      <div className="sp-gallery">
        <div className="sp-stage" role="img" aria-label={p.name} ref={stageRef}>
          <ProductArt product={p} />
        </div>
      </div>
    );
  }

  /** Slides to photo `i` (wrapping round at either end), chosen by the member: the auto slide stops. */
  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    setStopped(true);
    const next = (i + count) % count;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
    setPhoto(next);
  };

  /** Keeps the counter and thumbnails on the photo in view while it is swiped. */
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.min(count - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth)));
    if (i !== photo && !autoMoving.current) setPhoto(i);
  };

  return (
    <div className="sp-gallery">
      <div
        className="sp-viewer"
        aria-roledescription="carousel"
        aria-label={`${p.name} photos`}
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        // A finger on the photo is a swipe: the member has taken over.
        onTouchStart={() => setStopped(true)}
      >
        <div
          className="sp-track"
          ref={track}
          tabIndex={0}
          onScroll={onScroll}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              go(photo + (e.key === 'ArrowRight' ? 1 : -1));
            }
          }}
        >
          {p.images.map((src, i) => (
            <div
              key={src}
              className="sp-stage sp-slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`Photo ${i + 1} of ${count}`}
              aria-hidden={i !== photo}
              // "Add to cart" flies the photo in view into the header's cart.
              ref={i === photo ? stageRef : undefined}
            >
              <ProductArt product={p} image={src} />
            </div>
          ))}
        </div>
        {/* Announced only when the member moves it, not on every automatic slide. */}
        <span className="sp-gcount" aria-live={stopped ? 'polite' : 'off'}>
          {photo + 1} / {count}
        </span>
        <span className="sp-gdots" aria-hidden="true">
          {p.images.map((src, i) => (
            <span key={src} className={i === photo ? 'on' : undefined} />
          ))}
        </span>
      </div>
      <div className="sp-gthumbs" role="group" aria-label="Choose a photo">
        {p.images.map((src, i) => (
          <button
            type="button"
            key={src}
            className={`sp-gthumb${i === photo ? ' on' : ''}`}
            aria-label={`Show photo ${i + 1} of ${count}`}
            aria-pressed={i === photo}
            onClick={() => go(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
    </div>
  );
};

export const ProductView: React.FC<{ product: ShopProduct }> = ({ product: p }) => {
  const router = useRouter();
  const { ready, addLine, setDirect } = useShop();
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const sizesRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const heading = usePageArrival(p.name);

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
            <ProductGallery product={p} stageRef={stageRef} />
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

              {(p.about.length > 0 || p.care) && (
              <div className="sp-more">
                <h2>About this product</h2>
                {p.about.length > 0 && (
                  <ul>
                    {p.about.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                )}
                {p.care && (
                  <p>
                    <b>Care.</b> {p.care}
                  </p>
                )}
              </div>
              )}
            </div>
          </div>
        </div>
      </section>
      {chartOpen && <SizeChartDialog product={p} size={size} onClose={() => setChartOpen(false)} />}
    </div>
  );
};

export default ProductView;
