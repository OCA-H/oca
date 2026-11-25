'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { flyToCart } from '@/app/(view)/common/helper/cartBadge';
import { useShop } from '../handler/ShopProvider';
import { formatDate, itemOption, money, orderState, orderToLines, plural } from '../helper/shop.helper';
import type { MemberShopOrder } from '../services/shop.service';
import { SHOP_ROUTES } from '../content/shop.content';
import { ShopCrumb, ShopIcon, usePageArrival } from './ShopParts';
import { OrderItemThumb } from './OrderDetailView';

interface OrderHistoryViewProps {
  orders: MemberShopOrder[];
  total: number;
  page: number;
  pageSize: number;
}

/** "Columban Polo, Crest Mug and 2 more". */
const namesLine = (order: MemberShopOrder) => {
  const names = order.items.map((i) => i.name);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
};

/** What the member sees under the names: the one item's option, or where the order has got to. */
const subLine = (order: MemberShopOrder) => {
  if (order.status === 'paid') {
    if (order.deliveryStatus === 'cancelled') return `Cancelled ${formatDate(order.cancelledAt)}${order.refund ? ` · ${money(order.refund.amount)} refunded` : ''}`;
    if (order.refund) return `${money(order.refund.amount)} refunded ${formatDate(order.refund.at)}`;
    if (order.deliveryStatus === 'delivered') return `Delivered ${formatDate(order.deliveredAt)}`;
    if (order.deliveryStatus === 'shipped') return `Shipped ${formatDate(order.shippedAt)}${order.deliveryNote ? ` · ${order.deliveryNote}` : ''}`;
    return 'Being prepared · delivery in about a week';
  }
  if (order.items.length === 1) return `${itemOption(order.items[0])} · Qty ${order.items[0].quantity}`;
  return plural(order.itemCount, 'item', 'items');
};

export const OrderHistoryView: React.FC<OrderHistoryViewProps> = ({ orders, total, page, pageSize }) => {
  const router = useRouter();
  const { products, ready, addLines, showToast } = useShop();
  const heading = usePageArrival('My orders');
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);

  const reorder = (order: MemberShopOrder, e: React.MouseEvent<HTMLButtonElement>) => {
    const lines = orderToLines(order, products);
    if (!lines.length) {
      showToast('These items are no longer on sale.');
      return;
    }
    addLines(lines);
    // The items fly into the header's cart, then the cart opens.
    flyToCart(e.currentTarget.closest('.sp-order')?.querySelector('.sp-thumb') ?? e.currentTarget).then(() => router.push(SHOP_ROUTES.cart));
  };

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], ['My orders', null]]} />
      <section className="sp-sec tight">
        <div className="wrap">
          <div className="sp-head">
            <div>
              <h1 className="sp-h1" ref={heading} tabIndex={-1}>
                My orders
              </h1>
              <p className="sp-sub">
                {total ? `Everything you have ordered from the OCA Shop, newest first.` : 'Your OCA Shop orders will appear here.'}
              </p>
            </div>
            {total > 0 && (
              <Link className="btn btn-secondary" href={SHOP_ROUTES.shop}>
                Continue shopping
              </Link>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="sp-card-box sp-empty">
              <span className="sp-empty-ic">
                <ShopIcon name="box" />
              </span>
              <h2>{page > 1 ? 'No more orders' : 'No orders yet'}</h2>
              <p>{page > 1 ? 'You have reached the end of your orders.' : 'When you buy something from the shop, you can follow it here, from payment to your door.'}</p>
              <Link className="btn btn-primary" href={page > 1 ? SHOP_ROUTES.orders : SHOP_ROUTES.shop}>
                {page > 1 ? 'Back to the first page' : 'Browse the shop'}
              </Link>
            </div>
          ) : (
            <>
              <ul className="sp-orders" aria-label="Your orders">
                {orders.map((order) => {
                  const state = orderState(order);
                  const unpaid = order.status === 'failed' || order.status === 'cancelled';
                  return (
                    <li className="sp-order" key={order.orderId}>
                      <div className="sp-order-top">
                        <dl>
                          <div>
                            <dt>Placed</dt>
                            <dd>{formatDate(order.createdAt)}</dd>
                          </div>
                          <div>
                            <dt>Total</dt>
                            <dd>{money(order.amount)}</dd>
                          </div>
                          <div>
                            <dt>Order</dt>
                            <dd>{order.orderId}</dd>
                          </div>
                        </dl>
                        <span className={`sp-pill t-${state.tone}`}>{state.label}</span>
                      </div>
                      <div className="sp-order-body">
                        <div className="sp-order-items">
                          <div className="sp-thumbs" aria-hidden="true">
                            {order.items.slice(0, 3).map((item) => (
                              <OrderItemThumb key={`${item.slug}-${item.size ?? ''}`} slug={item.slug} />
                            ))}
                          </div>
                          <div className="sp-order-names">
                            <b>{namesLine(order)}</b>
                            <span>{subLine(order)}</span>
                          </div>
                        </div>
                        <div className="sp-order-acts">
                          <Link className="btn btn-secondary btn-sm" href={SHOP_ROUTES.order(order.orderId)} aria-label={`View order ${order.orderId}`}>
                            View order
                          </Link>
                          {(order.status === 'paid' || unpaid) && (
                            <button type="button" className="btn btn-primary btn-sm" onClick={(e) => reorder(order, e)} disabled={!ready}>
                              {unpaid ? 'Try again' : 'Buy again'}
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {pages > 1 && (
                <div className="sp-pager">
                  <span role="status">
                    Showing {from}–{to} of {plural(total, 'order', 'orders')}
                  </span>
                  <nav aria-label="Pages of orders">
                    {page > 1 ? (
                      <Link className="btn btn-secondary btn-sm" href={`${SHOP_ROUTES.orders}?page=${page - 1}`}>
                        ← Newer
                      </Link>
                    ) : null}
                    {page < pages ? (
                      <Link className="btn btn-secondary btn-sm" href={`${SHOP_ROUTES.orders}?page=${page + 1}`}>
                        Older →
                      </Link>
                    ) : null}
                  </nav>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
};

export default OrderHistoryView;
