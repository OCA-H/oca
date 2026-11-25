'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SHOP_SETTINGS, hasSizes, type ShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { useShop } from '../handler/ShopProvider';
import { calc, money, plural } from '../helper/shop.helper';
import { SHOP_ROUTES } from '../content/shop.content';
import { DeliveryNote, ProductArt, ShopCrumb, SizeSelect, usePageArrival } from './ShopParts';
import { SizeChartDialog } from './SizeChartDialog';
import { CartRowsSkeleton } from './ShopSkeletons';

export const CartView: React.FC = () => {
  const router = useRouter();
  const { products, ready, cart, setQty, setSize, removeLine, restoreLine, setDirect, showToast } = useShop();
  const [chart, setChart] = useState<{ product: ShopProduct; size: string } | null>(null);
  const heading = usePageArrival('Your cart', ready);
  const c = calc(cart, products);

  const remove = (i: number) => {
    const gone = removeLine(i);
    if (!gone) return;
    const p = c.items[i]?.product;
    showToast(
      <>
        <b>{p?.name}</b>
        {gone.size && ` (${gone.size})`} removed
      </>,
      { label: 'Undo', onClick: () => restoreLine(i, gone) }
    );
  };

  const goCheckout = () => {
    // Checking out the cart, not a "Buy now" item from earlier.
    setDirect(null);
    router.push(SHOP_ROUTES.checkout);
  };

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], ['Cart', null]]} />
      <section className="sp-sec tight">
        <div className="wrap">
          <h1 className="sp-h1" ref={heading} tabIndex={-1}>
            Your cart
          </h1>
          <p className="sp-sub">
            {!ready ? ' ' : cart.length ? 'Review your items, sizes and quantities before you continue.' : 'Nothing here yet.'}
          </p>

          {!ready ? (
            <CartRowsSkeleton />
          ) : !cart.length ? (
            <div className="sp-card-box sp-empty">
              <h2>Your cart is empty</h2>
              <p>Add something you like and it will wait for you here.</p>
              <Link className="btn btn-primary" href={SHOP_ROUTES.shop}>
                Browse the shop
              </Link>
            </div>
          ) : (
            <div className="sp-cartgrid">
              <div className="sp-card-box sp-ci-box">
                {/* Column headings: on wide screens every row lines up under them. */}
                <div className="sp-ci-head" aria-hidden="true">
                  <span>Item</span>
                  <span>Quantity</span>
                  <span>Total</span>
                </div>
                <ul className="sp-ci-list" aria-label="Items in your cart">
                  {c.items.map((x, i) => (
                    <li className="sp-ci" key={`${x.product.slug}-${x.size}`}>
                      <Link className="sp-thumb sp-ci-thumb" href={SHOP_ROUTES.product(x.product.slug)} aria-label={x.product.name}>
                        <ProductArt product={x.product} />
                      </Link>

                      <div className="sp-ci-info">
                        <Link className="sp-ci-name" href={SHOP_ROUTES.product(x.product.slug)}>
                          {x.product.name}
                        </Link>
                        <span className="sp-ci-each">{money(x.product.price)} each</span>
                        <div className="sp-ci-opt">
                          {hasSizes(x.product) ? (
                            <>
                              <div className="sp-ci-size">
                                <SizeSelect product={x.product} value={x.size} onChange={(v) => setSize(i, v)} compact />
                              </div>
                              <button
                                type="button"
                                className="sp-link sp-ci-chart"
                                aria-haspopup="dialog"
                                aria-label={`Size chart for ${x.product.name}`}
                                onClick={() => setChart({ product: x.product, size: x.size })}
                              >
                                Size chart
                              </button>
                            </>
                          ) : (
                            x.product.unit && <span className="sp-ci-unit">{x.product.unit}</span>
                          )}
                        </div>
                      </div>

                      <div className="sp-ci-qty">
                        <div className="sp-qty sm" role="group" aria-label={`Quantity of ${x.product.name}`}>
                          <button type="button" aria-label="Fewer" disabled={x.qty <= 1} onClick={() => setQty(i, x.qty - 1)}>
                            −
                          </button>
                          <output>{x.qty}</output>
                          <button type="button" aria-label="More" disabled={x.qty >= SHOP_SETTINGS.maxQty} onClick={() => setQty(i, x.qty + 1)}>
                            +
                          </button>
                        </div>
                      </div>

                      <div className="sp-ci-total">
                        <span className="sp-ci-price">{money(x.total)}</span>
                        <button type="button" className="sp-ci-remove" onClick={() => remove(i)} aria-label={`Remove ${x.product.name}${x.size ? `, size ${x.size}` : ''}`}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" />
                          </svg>
                          <span className="sp-ci-remove-t">Remove</span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="sp-ci-foot">
                  <Link className="sp-link" href={SHOP_ROUTES.shop}>
                    ← Continue shopping
                  </Link>
                  <span>
                    {plural(c.count, 'item', 'items')} · <b>{money(c.sub)}</b>
                  </span>
                </div>
              </div>

              <div className="sp-card-box sp-sum">
                <h2>Order summary</h2>
                <div className="sp-rows">
                  <div>
                    <span>{plural(c.count, 'item', 'items')}</span>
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
                <button type="button" className="btn btn-primary sp-block" onClick={goCheckout}>
                  Continue to delivery details
                </button>
                <DeliveryNote />
              </div>
            </div>
          )}
        </div>
      </section>
      {chart && <SizeChartDialog product={chart.product} size={chart.size} onClose={() => setChart(null)} />}
    </div>
  );
};

export default CartView;
