'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useContact } from '@/app/(view)/common/component/ContactProvider';
import { redirectToCcAvenue } from '@/app/(view)/common/helper/ccavenue';
import { useShop } from '../handler/ShopProvider';
import { calc, money } from '../helper/shop.helper';
import { ApiError, shopService } from '../services/shop.service';
import { SHOP_CONTENT, SHOP_ROUTES } from '../content/shop.content';
import { CheckoutSteps, DeliveryNote, OrderSummary, ShopCrumb, ShopIcon, usePageArrival } from './ShopParts';
import { PaymentSkeleton } from './ShopSkeletons';

/**
 * Step 2: the member checks the order and the address, then pays on CCAvenue's page. The order is
 * created on the server (which prices it) only when they press Pay; CCAvenue then sends them back
 * to the order's page, which confirms it.
 */
export const PaymentView: React.FC = () => {
  const router = useRouter();
  const contact = useContact();
  const { products, ready, cart, direct, buyer, setPending } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lines = direct ? [direct] : cart;
  const heading = usePageArrival('Payment', ready && lines.length > 0 && Boolean(buyer));
  const c = calc(lines, products);

  // Arrived without an order or an address: back a step.
  useEffect(() => {
    if (!ready) return;
    if (lines.length === 0) router.replace(SHOP_ROUTES.shop);
    else if (!buyer) router.replace(SHOP_ROUTES.checkout);
  }, [ready, lines.length, buyer, router]);

  const pay = async () => {
    if (!buyer || busy) return;
    setBusy(true);
    setError(null);
    try {
      const source = direct ? 'direct' : 'cart';
      const checkout = await shopService.checkout(lines, buyer, source);
      setPending({ orderId: checkout.orderId, source, lines });
      redirectToCcAvenue(checkout);
      // The page is navigating away; leave the button busy.
    } catch (err) {
      const fieldMessage = err instanceof ApiError ? Object.values(err.fields).find(Boolean) : undefined;
      setError(fieldMessage ?? (err instanceof Error ? err.message : 'Something went wrong. Please try again.'));
      setBusy(false);
    }
  };

  if (!ready || lines.length === 0 || !buyer) return <PaymentSkeleton />;

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], ['Payment', null]]} />
      <section className="sp-sec tight">
        <div className="wrap">
          <CheckoutSteps current={2} />
          <h1 className="sp-h1" ref={heading} tabIndex={-1}>
            {SHOP_CONTENT.payment.title}
          </h1>
          <p className="sp-sub">Pay {money(c.total)} securely with UPI, a card or net banking.</p>

          <div className="sp-pay">
            <div className="sp-card-box sp-paybox">
              <span className="sp-pay-ic">
                <ShopIcon name="lock" />
              </span>
              <p className="sp-pay-k">Amount to pay</p>
              <p className="sp-amt">{money(c.total)}</p>
              <p className="sp-pay-meta">
                {c.count} {c.count === 1 ? 'item' : 'items'} · Delivery {c.ship ? money(c.ship) : 'included'}
              </p>
              {error && (
                <div className="sp-alert" role="alert">
                  <div>
                    <b>We could not start your payment.</b>
                    {error}
                  </div>
                </div>
              )}
              <button type="button" className="btn btn-primary sp-buy" onClick={pay} disabled={busy} aria-busy={busy}>
                {busy ? (
                  <>
                    <span className="sp-btn-spin" aria-hidden="true" />
                    Taking you to CCAvenue…
                  </>
                ) : (
                  `Pay ${money(c.total)} securely`
                )}
              </button>
              <ul className="sp-methods" aria-label="Ways to pay">
                {SHOP_CONTENT.payment.methods.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="sp-pay-secure">
                <ShopIcon name="lock" />
                <span>{SHOP_CONTENT.payment.secure}</span>
              </p>
            </div>

            <div>
              <ol className="sp-how">
                {SHOP_CONTENT.payment.how.map((step) => (
                  <li key={step.title}>
                    {step.title}
                    <small>{step.desc}</small>
                  </li>
                ))}
              </ol>
              <OrderSummary
                lines={lines}
                plain
                change={direct ? { label: 'Change', href: SHOP_ROUTES.product(direct.slug) } : { label: 'Edit cart', href: SHOP_ROUTES.cart }}
              />
              <div className="sp-card-box sp-addr-box">
                <p className="sp-hint">
                  <b>Delivering to</b> ·{' '}
                  <Link className="sp-link" href={SHOP_ROUTES.checkout}>
                    Edit
                  </Link>
                </p>
                <address className="sp-addr">
                  <b>{buyer.name}</b>
                  <br />
                  {buyer.a1}
                  {buyer.a2 && (
                    <>
                      <br />
                      {buyer.a2}
                    </>
                  )}
                  <br />
                  {buyer.city}, {buyer.state} {buyer.pin}
                  <br />
                  Mobile: {buyer.mobile}
                  {buyer.email && (
                    <>
                      <br />
                      {buyer.email}
                    </>
                  )}
                </address>
              </div>
              <DeliveryNote />
              <p className="sp-help">
                Need help? Write to <a href={contact.mailto('OCA Shop order')}>{contact.email}</a> or call <a href={contact.tel}>{contact.phone}</a>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default PaymentView;
