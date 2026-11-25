'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { flyToCart } from '@/app/(view)/common/helper/cartBadge';
import { useContact } from '@/app/(view)/common/component/ContactProvider';
import { findShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { useShop } from '../handler/ShopProvider';
import { formatDate, formatDateTime, formatPaymentMode, itemOption, money, orderState, orderToLines, plural } from '../helper/shop.helper';
import type { MemberShopOrder } from '../services/shop.service';
import { SHOP_ROUTES } from '../content/shop.content';
import { CheckoutSteps, DeliveryNote, ProductArt, ShopCrumb, ShopIcon, usePageArrival } from './ShopParts';

/** "Dr. Asha Rao" → "Asha". */
const firstName = (fullName: string) =>
  fullName.replace(/^(mr|mrs|ms|miss|dr|prof|col|capt|maj|gen|lt|brig|rev|hon)\.?\s+/i, '').split(' ')[0] || 'there';

/** The item's picture from the catalogue, or a parcel for a product no longer in the shop. */
export const OrderItemThumb: React.FC<{ slug: string }> = ({ slug }) => {
  const product = findShopProduct(slug);
  return <div className="sp-thumb">{product ? <ProductArt product={product} /> : <ShopIcon name="box" />}</div>;
};

/** Placed → Paid → Shipped → Delivered, for a paid order. */
const DeliveryTrack: React.FC<{ order: MemberShopOrder }> = ({ order }) => {
  const steps = [
    { label: 'Placed', at: order.createdAt },
    { label: 'Paid', at: order.paidAt },
    { label: 'Shipped', at: order.shippedAt },
    { label: 'Delivered', at: order.deliveredAt },
  ];
  const reached = order.deliveryStatus === 'delivered' ? 3 : order.deliveryStatus === 'shipped' ? 2 : 1;
  return (
    <ol className="sp-track" aria-label="Delivery progress">
      {steps.map((s, i) => {
        const k = i < reached ? 'done' : i === reached ? 'now' : '';
        return (
          <li key={s.label} className={k} aria-current={k === 'now' ? 'step' : undefined}>
            <span className="dot">{i <= reached && <ShopIcon name="check" />}</span>
            <span>
              {s.label}
              <small>{i <= reached && s.at ? formatDate(s.at) : i === reached + 1 && i === 2 ? 'Next' : ' '}</small>
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export const OrderDetailView: React.FC<{ order: MemberShopOrder; placed: boolean; error: boolean }> = ({ order, placed, error }) => {
  const router = useRouter();
  const contact = useContact();
  const { ready, completeOrder, addLines, showToast } = useShop();
  const state = orderState(order);
  const paid = order.status === 'paid';
  const cancelled = order.deliveryStatus === 'cancelled';
  const unpaid = order.status === 'failed' || order.status === 'cancelled';
  const confirmation = placed && paid;
  const heading = usePageArrival(confirmation ? 'Order confirmed' : `Order ${order.orderId}`);
  const helpSubject = `OCA Shop order ${order.orderId}`;

  // Paid: what this order was made from leaves the cart (a "Buy now" never empties it).
  useEffect(() => {
    if (ready && paid) completeOrder(order.orderId);
  }, [ready, paid, order.orderId, completeOrder]);

  // A pending order is asked about again (the server checks CCAvenue on each load) for a few minutes,
  // so a payment that comes through shows here without the member doing anything.
  const pending = order.status === 'pending';
  useEffect(() => {
    if (!pending) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tries > 18) clearInterval(timer);
      else router.refresh();
    }, 10_000);
    return () => clearInterval(timer);
  }, [pending, router]);

  const reorder = (e: React.MouseEvent<HTMLButtonElement>) => {
    const lines = orderToLines(order);
    if (!lines.length) {
      showToast('These items are no longer on sale.');
      return;
    }
    addLines(lines);
    // The items fly into the header's cart, then the cart opens.
    flyToCart(document.querySelector('.sp-od .sp-thumb') ?? e.currentTarget).then(() => router.push(SHOP_ROUTES.cart));
  };

  const notice = error && !paid
    ? { title: 'We could not confirm your payment yet.', text: 'Something went wrong while reading the result from CCAvenue. Please do not pay again: if money left your account, this order updates by itself within a few minutes, and we email you once it is confirmed.' }
    : order.status === 'pending'
      ? { title: 'We are waiting for your payment to be confirmed.', text: 'If you have paid, this page updates by itself within a few minutes. Please do not pay again for this order.' }
      : order.status === 'failed'
        ? { title: 'Your payment did not go through.', text: `${order.message ?? 'Your bank or CCAvenue declined the payment.'} No order was placed. If money left your account, it is normally returned by your bank within 5 to 7 working days.` }
        : order.status === 'cancelled'
          ? { title: 'The payment was cancelled.', text: 'No money was taken. You can put these items back in your cart and try again whenever you are ready.' }
          : cancelled
            ? {
                title: 'This order was cancelled.',
                text: `${order.cancelReason ? `${order.cancelReason}. ` : ''}${
                  order.refund
                    ? `${money(order.refund.amount)} has been refunded${order.refund.method === 'ccavenue' ? ' to the card, UPI or bank account you paid with; banks usually show it within 5 to 7 working days' : ''}.`
                    : 'If you are owed a refund, the Secretariat will be in touch.'
                }`,
              }
            : order.refund
              ? { title: `${money(order.refund.amount)} has been refunded for this order.`, text: order.refund.method === 'ccavenue' ? 'It goes back to the card, UPI or bank account you paid with; banks usually show it within 5 to 7 working days.' : `Refund reference: ${order.refund.reference ?? '—'}.` }
              : order.status === 'rejected'
            ? { title: 'This order was closed by the Secretariat.', text: 'Nothing will be sent for it. If you paid for it, write to us with the order number and we will sort it out.' }
            : null;

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], ['My orders', SHOP_ROUTES.orders], [confirmation ? 'Order confirmed' : order.orderId, null]]} />
      <section className="sp-sec tight">
        <div className="wrap">
          {placed && <CheckoutSteps current={paid ? 4 : 2} />}

          {confirmation ? (
            <div className="sp-done">
              <span className="sp-done-ic">
                <ShopIcon name="check" />
              </span>
              <h1 ref={heading} tabIndex={-1}>
                Thank you, {firstName(order.fullName)}!
              </h1>
              <p className="sub">
                Your order <b>{order.orderId}</b> is confirmed and paid. A confirmation has been emailed to {order.email}.
              </p>
              <DeliveryNote mobile={order.mobile} />
            </div>
          ) : (
            <>
              <div className="sp-od-head">
                <h1 className="sp-h1" ref={heading} tabIndex={-1}>
                  Order {order.orderId}
                </h1>
                <span className={`sp-pill t-${state.tone}`}>{state.label}</span>
              </div>
              <p className="sp-od-meta">
                <span>
                  Placed <b>{formatDateTime(order.createdAt)}</b>
                </span>
                <span>
                  <b>{plural(order.itemCount, 'item', 'items')}</b>
                </span>
                <span>
                  Total <b>{money(order.amount)}</b>
                </span>
              </p>
            </>
          )}

          {notice && (
            <div className="sp-alert" role="alert">
              <div>
                <b>{notice.title}</b>
                {notice.text}
              </div>
            </div>
          )}

          <div className="sp-od">
            <div className="sp-od-main">
              {paid && !cancelled && (
                <div className="sp-card-box">
                  <h2 className="sm">Delivery</h2>
                  <DeliveryTrack order={order} />
                  {order.deliveryNote && <p className="sp-track-note">{order.deliveryNote}</p>}
                  {!confirmation && order.deliveryStatus !== 'delivered' && (
                    <p className="sp-hint" style={{ marginTop: 16 }}>
                      A person from our team will contact you on {order.mobile} with delivery updates.
                    </p>
                  )}
                </div>
              )}

              <div className="sp-card-box">
                <h2 className="sm">
                  Items{order.itemCount > 1 && <small className="sp-n">{plural(order.itemCount, 'item', 'items')}</small>}
                </h2>
                <div className="sp-sum-list">
                  {order.items.map((item) => (
                    <div className="sp-sum-item" key={`${item.slug}-${item.size ?? ''}`}>
                      <OrderItemThumb slug={item.slug} />
                      <div className="sp-sum-t">
                        <b>{findShopProduct(item.slug) ? <Link href={SHOP_ROUTES.product(item.slug)}>{item.name}</Link> : item.name}</b>
                        <span>
                          {itemOption(item)} · {money(item.unitPrice)} × {item.quantity}
                        </span>
                      </div>
                      <span className="sp-sum-p">{money(item.lineTotal)}</span>
                    </div>
                  ))}
                </div>
                <div className="sp-rows" style={{ marginTop: 16, marginBottom: 0 }}>
                  <div>
                    <span>Item total</span>
                    <span>{money(order.itemTotal)}</span>
                  </div>
                  <div>
                    <span>Delivery</span>
                    <span>{order.deliveryCharge ? money(order.deliveryCharge) : 'Included'}</span>
                  </div>
                  <div className="tot">
                    <span>{paid ? 'Total paid' : 'Total'}</span>
                    <span>{money(order.amount)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="sp-od-side">
              <div className="sp-card-box">
                <h2 className="sm">Delivering to</h2>
                <address className="sp-addr">
                  <b>{order.fullName}</b>
                  <br />
                  {order.addressLine1}
                  {order.addressLine2 && (
                    <>
                      <br />
                      {order.addressLine2}
                    </>
                  )}
                  <br />
                  {order.city}, {order.state} {order.pincode}
                  <br />
                  Mobile: {order.mobile}
                  <br />
                  {order.email}
                </address>
              </div>

              <div className="sp-card-box">
                <h2 className="sm">Payment</h2>
                <dl className="sp-kv">
                  <div>
                    <dt>Order number</dt>
                    <dd>{order.orderId}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{paid ? 'Paid' : state.label}</dd>
                  </div>
                  {order.paidAt && (
                    <div>
                      <dt>Paid on</dt>
                      <dd>{formatDateTime(order.paidAt)}</dd>
                    </div>
                  )}
                  {formatPaymentMode(order.paymentMode) && (
                    <div>
                      <dt>Method</dt>
                      <dd>{formatPaymentMode(order.paymentMode)}</dd>
                    </div>
                  )}
                  {order.refund && (
                    <div>
                      <dt>Refunded</dt>
                      <dd>
                        {money(order.refund.amount)}
                        {order.refund.at ? ` · ${formatDate(order.refund.at)}` : ''}
                      </dd>
                    </div>
                  )}
                  {paid && order.trackingId && (
                    <div>
                      <dt>CCAvenue ref.</dt>
                      <dd>{order.trackingId}</dd>
                    </div>
                  )}
                </dl>
              </div>

              <div className="sp-od-acts">
                {unpaid ? (
                  <button type="button" className="btn btn-primary" onClick={reorder} disabled={!ready}>
                    Try again
                  </button>
                ) : confirmation ? (
                  <Link className="btn btn-primary" href={SHOP_ROUTES.shop}>
                    Continue shopping
                  </Link>
                ) : (
                  paid && (
                    <button type="button" className="btn btn-primary" onClick={reorder} disabled={!ready}>
                      Buy again
                    </button>
                  )
                )}
                {paid && (
                  <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
                    Print
                  </button>
                )}
                <Link className="sp-link" href={SHOP_ROUTES.orders}>
                  All my orders
                </Link>
              </div>
              <p className="sp-help">
                Need help with this order? Write to <a href={contact.mailto(helpSubject)}>{contact.email}</a> or call{' '}
                <a href={contact.tel}>{contact.phone}</a> and quote {order.orderId}.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default OrderDetailView;
