'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

// The header's cart icon on every page: how many items the signed-in member has in their shop cart,
// and the "flies into the cart" animation when something is added. The cart itself lives in this
// browser's localStorage, per member (see the shop's ShopProvider), so the header reads it from there
// and hears about changes through events rather than needing the shop's state on every page.

/** Where a member's cart is kept in this browser. */
export const cartStorageKey = (userId: number) => `ocaShopCart:${userId}`;

/** Sent on this page whenever the cart is saved (the storage event only reaches other tabs). */
const CART_CHANGE_EVENT = 'oca-cart-change';
/** Sent when an addition lands in the cart, so the badge bounces. */
const CART_BUMP_EVENT = 'oca-cart-bump';

/** Tells the header the cart was saved. */
export const announceCartChange = () => window.dispatchEvent(new Event(CART_CHANGE_EVENT));

function subscribe(onChange: () => void) {
  window.addEventListener(CART_CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CART_CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Items in the member's cart: the sum of the quantities saved. */
function readCount(userId: number | null): number {
  if (userId === null) return 0;
  try {
    const lines: unknown = JSON.parse(window.localStorage.getItem(cartStorageKey(userId)) ?? '[]');
    if (!Array.isArray(lines)) return 0;
    return lines.reduce((n: number, l) => n + (Number.isInteger(l?.qty) && l.qty > 0 ? l.qty : 0), 0);
  } catch {
    return 0;
  }
}

/** The member's cart count, kept current, and a value that changes on each addition (for the bounce). */
export function useCartBadge(userId: number | null) {
  const count = useSyncExternalStore(
    subscribe,
    () => readCount(userId),
    () => 0
  );
  const [bump, setBump] = useState(0);
  useEffect(() => {
    const onBump = () => setBump((b) => b + 1);
    window.addEventListener(CART_BUMP_EVENT, onBump);
    return () => window.removeEventListener(CART_BUMP_EVENT, onBump);
  }, []);
  return { count, bump };
}

/** The header cart icon that is on screen (desktop and phone headers differ), or null. */
function cartTarget(): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>('[data-cart-target]');
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/**
 * Animates something "going into the cart": a copy of `source` (a product picture, or the button
 * pressed) shrinks along an arc into the header's cart icon, then the badge bounces. Without a
 * visible cart icon, or for people who ask for less motion, only the bounce happens. Resolves once
 * it has landed, so a page can move on afterwards.
 */
export function flyToCart(source: Element | null): Promise<void> {
  const bounce = () => window.dispatchEvent(new Event(CART_BUMP_EVENT));
  const target = cartTarget();
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!source || !target || reduce || typeof document.body.animate !== 'function') {
    bounce();
    return Promise.resolve();
  }

  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const size = Math.min(Math.max(Math.min(from.width, from.height), 56), 140);
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;
  const dx = to.left + to.width / 2 - (startX + size / 2);
  const dy = to.top + to.height / 2 - (startY + size / 2);

  const ghost = document.createElement('div');
  ghost.className = 'cart-fly';
  ghost.setAttribute('aria-hidden', 'true');
  // The product picture when there is one (its photo, or the <svg> drawing), else a plain dot.
  const art = source.querySelector('img, svg');
  if (art) ghost.appendChild(art.cloneNode(true));
  Object.assign(ghost.style, { left: `${startX}px`, top: `${startY}px`, width: `${size}px`, height: `${size}px` });
  document.body.appendChild(ghost);

  const end = 22 / size;
  const animation = ghost.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1, offset: 0 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(${(1 + end) / 2})`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${end})`, opacity: 0.35, offset: 1 },
    ],
    { duration: 720, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' }
  );
  return new Promise((resolve) => {
    const done = () => {
      ghost.remove();
      bounce();
      resolve();
    };
    animation.onfinish = done;
    animation.oncancel = done;
  });
}
