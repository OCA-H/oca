/** Every shop address in one place; all under /sv, so proxy.ts signs visitors in first. */
export const SHOP_ROUTES = {
  shop: '/sv/shop',
  product: (slug: string) => `/sv/shop/products/${encodeURIComponent(slug)}`,
  cart: '/sv/shop/cart',
  checkout: '/sv/shop/checkout',
  payment: '/sv/shop/checkout/payment',
  orders: '/sv/shop/orders',
  order: (orderId: string) => `/sv/shop/orders/${encodeURIComponent(orderId)}`,
} as const;

export const SHOP_CONTENT = {
  hero: {
    eyebrow: 'OCA Store',
    title: 'Wear the crest',
    lead: 'Simple goodies from the Old Columbans Association, for members. Pick what you like, pay securely online, and we will get it to you.',
  },
  facts: {
    delivery: 'Delivery in about a week',
    secure: 'Pay securely by UPI, card or net banking',
  },
  payment: {
    title: 'Review and pay',
    secure: 'Secured by CCAvenue · Paid in Indian Rupees',
    methods: ['UPI', 'Cards', 'Net banking', 'Wallets'],
    how: [
      { title: 'Check your order and address', desc: 'Everything on this page is what we will send, and where.' },
      { title: 'Pay on CCAvenue’s secure page', desc: 'Choose UPI, a card or net banking. We never see your card details.' },
      { title: 'Come back to your confirmation', desc: 'Your order is confirmed the moment the payment goes through, and we email you.' },
    ],
  },
} as const;
