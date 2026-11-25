'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/app/(view)/common/helper/useAuth';
import { announceCartChange, cartStorageKey } from '@/app/(view)/common/helper/cartBadge';
import { SHOP_SETTINGS, findShopProduct, type ShopLineInput, type ShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { tidyLines } from '../helper/shop.helper';
import type { ShopBuyer } from '../services/shop.service';

// The shop's state for the signed-in member, shared by every shop page (the shop layout renders the
// provider once, so it survives moving between pages):
//   cart    what "Add to cart" collected. Remembered in this browser, per member (localStorage).
//   direct  the one item bought with "Buy now"; the cart is left alone. This tab only.
//   buyer   the delivery details typed in. This tab only.
//   pending the order sent to CCAvenue, so the confirmation can empty the cart. This tab only.

/** What was sent to CCAvenue, so the order page can tidy up once it is paid. */
export interface PendingOrder {
  orderId: string;
  source: 'direct' | 'cart';
  lines: ShopLineInput[];
}

interface Toast {
  id: number;
  text: React.ReactNode;
  action?: { label: string; href?: string; onClick?: () => void };
}

interface ShopState {
  /** The products on sale, in shop order (from the database, via the shop layout). */
  products: ShopProduct[];
  /** The product with this slug, or null if it is no longer in the shop. */
  findProduct: (slug: string) => ShopProduct | null;
  /** False until the member is known and their cart has been read. */
  ready: boolean;
  cart: ShopLineInput[];
  cartCount: number;
  direct: ShopLineInput | null;
  buyer: ShopBuyer | null;
  toast: Toast | null;
  addLine: (line: ShopLineInput) => void;
  /** Puts several lines in the cart (an earlier order, bought again). */
  addLines: (lines: ShopLineInput[]) => void;
  setQty: (index: number, qty: number) => void;
  setSize: (index: number, size: string) => void;
  removeLine: (index: number) => ShopLineInput | null;
  restoreLine: (index: number, line: ShopLineInput) => void;
  setDirect: (line: ShopLineInput | null) => void;
  setBuyer: (buyer: ShopBuyer) => void;
  setPending: (pending: PendingOrder) => void;
  /** Once an order is paid: empties the cart (or forgets the "Buy now" item) that it was made from. */
  completeOrder: (orderId: string) => void;
  showToast: (text: React.ReactNode, action?: Toast['action']) => void;
  hideToast: () => void;
}

const ShopContext = createContext<ShopState | null>(null);

const cartKey = cartStorageKey;
const buyerKey = (userId: number) => `ocaShopBuyer:${userId}`;
const DIRECT_KEY = 'ocaShopDirect';
const PENDING_KEY = 'ocaShopPending';

function read<T>(store: Storage | undefined, key: string, fallback: T): T {
  try {
    const value = store?.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(store: Storage | undefined, key: string, value: unknown) {
  try {
    if (value === null) store?.removeItem(key);
    else store?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the shop still works for this page */
  }
}

/** The same product and size twice is one line. */
function merge(cart: ShopLineInput[], line: ShopLineInput): ShopLineInput[] {
  const i = cart.findIndex((l) => l.slug === line.slug && l.size === line.size);
  if (i < 0) return [...cart, { ...line, qty: Math.min(SHOP_SETTINGS.maxQty, line.qty) }];
  return cart.map((l, j) => (j === i ? { ...l, qty: Math.min(SHOP_SETTINGS.maxQty, l.qty + line.qty) } : l));
}

export const ShopProvider: React.FC<{ products: ShopProduct[]; children: React.ReactNode }> = ({ products, children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [loadedFor, setLoadedFor] = useState<number | null>(null);
  const [cart, setCart] = useState<ShopLineInput[]>([]);
  const [direct, setDirectState] = useState<ShopLineInput | null>(null);
  const [buyer, setBuyerState] = useState<ShopBuyer | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reads the member's saved state once they are known (and again if another member signs in),
  // during render rather than in an effect, so the page never shows a frame with the wrong cart.
  // userId is only known in the browser (useAuth has no answer on the server), so storage is there.
  if (userId !== null && loadedFor !== userId) {
    setLoadedFor(userId);
    setCart(tidyLines(read(window.localStorage, cartKey(userId), []), products));
    const savedDirect = tidyLines([read<ShopLineInput | null>(window.sessionStorage, DIRECT_KEY, null)].filter(Boolean), products);
    setDirectState(savedDirect[0] ?? null);
    setBuyerState(read<ShopBuyer | null>(window.sessionStorage, buyerKey(userId), null));
  }

  // The cart changed in another tab.
  useEffect(() => {
    if (userId === null) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === cartKey(userId)) setCart(tidyLines(read(window.localStorage, cartKey(userId), []), products));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId, products]);

  const ready = userId !== null && loadedFor === userId;

  // Nothing is written before the saved cart has been read, or it would be overwritten. (Pages'
  // effects run before this provider's, so a page acting on mount must wait for `ready`.)
  const saveCart = useCallback(
    (next: ShopLineInput[]) => {
      if (!ready || userId === null) return;
      setCart(next);
      write(window.localStorage, cartKey(userId), next);
      announceCartChange();
    },
    [ready, userId]
  );

  // Updaters read the latest cart through a ref, so quick clicks never work on a stale copy.
  const cartRef = useRef(cart);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  const hideToast = useCallback(() => setToast(null), []);
  const showToast = useCallback((text: React.ReactNode, action?: Toast['action']) => {
    setToast({ id: Date.now(), text, action });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5500);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const value = useMemo<ShopState>(
    () => ({
      products,
      findProduct: (slug) => findShopProduct(products, slug),
      ready,
      cart,
      cartCount: cart.reduce((n, l) => n + l.qty, 0),
      direct,
      buyer,
      toast,
      addLine: (line) => {
        saveCart(merge(cartRef.current, line));
      },
      addLines: (lines) => {
        saveCart(lines.reduce(merge, cartRef.current));
      },
      setQty: (index, qty) =>
        saveCart(cartRef.current.map((l, i) => (i === index ? { ...l, qty: Math.max(1, Math.min(SHOP_SETTINGS.maxQty, qty)) } : l))),
      setSize: (index, size) => {
        const current = cartRef.current;
        const line = current[index];
        if (!line || !size) return;
        // Changing to a size already in the cart combines the two lines.
        const rest = current.filter((_, i) => i !== index);
        const twin = rest.findIndex((l) => l.slug === line.slug && l.size === size);
        if (twin < 0) saveCart(current.map((l, i) => (i === index ? { ...l, size } : l)));
        else saveCart(rest.map((l, i) => (i === twin ? { ...l, qty: Math.min(SHOP_SETTINGS.maxQty, l.qty + line.qty) } : l)));
      },
      removeLine: (index) => {
        const gone = cartRef.current[index] ?? null;
        if (gone) saveCart(cartRef.current.filter((_, i) => i !== index));
        return gone;
      },
      restoreLine: (index, line) => {
        const next = [...cartRef.current];
        next.splice(Math.min(index, next.length), 0, line);
        saveCart(next);
      },
      setDirect: (line) => {
        setDirectState(line);
        write(window.sessionStorage, DIRECT_KEY, line);
      },
      setBuyer: (next) => {
        setBuyerState(next);
        if (userId !== null) write(window.sessionStorage, buyerKey(userId), next);
      },
      setPending: (pending) => write(window.sessionStorage, PENDING_KEY, pending),
      completeOrder: (orderId) => {
        if (!ready) return;
        const pending = read<PendingOrder | null>(window.sessionStorage, PENDING_KEY, null);
        if (!pending || pending.orderId !== orderId) return;
        if (pending.source === 'cart') {
          // Only what was bought leaves the cart; anything added since stays.
          let next = cartRef.current;
          for (const bought of pending.lines) {
            next = next
              .map((l) => (l.slug === bought.slug && l.size === bought.size ? { ...l, qty: l.qty - bought.qty } : l))
              .filter((l) => l.qty > 0);
          }
          saveCart(next);
        } else {
          setDirectState(null);
          write(window.sessionStorage, DIRECT_KEY, null);
        }
        write(window.sessionStorage, PENDING_KEY, null);
      },
      showToast,
      hideToast,
    }),
    [products, ready, cart, direct, buyer, toast, saveCart, userId, showToast, hideToast]
  );

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};

export function useShop(): ShopState {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used inside the shop layout (ShopProvider).');
  return ctx;
}
