import { ApiError, apiRequest } from '@/app/(view)/common/services/api.service';
import type { CcAvenueCheckoutData } from '@/app/(view)/common/helper/ccavenue';
import type { ShopLineInput } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';

export { ApiError };

/** The delivery details form, as the checkout API reads it. */
export interface ShopBuyer {
  name: string;
  mobile: string;
  /** The member's account email; shown, not edited: the confirmation always goes there. */
  email: string;
  a1: string;
  a2: string;
  city: string;
  state: string;
  pin: string;
}

export type {
  MemberShopOrder,
  MemberShopOrderItem,
  ShopDeliveryStatus,
  ShopPaymentStatus,
} from '@/app/api/(features)/sv/shop/services/shopOrderService';

export const shopService = {
  /**
   * Places the order (stored as pending, priced on the server) and returns what the browser posts
   * to CCAvenue. `source` says whether it was a "Buy now" or the whole cart.
   */
  checkout: async (lines: ShopLineInput[], buyer: ShopBuyer, source: 'direct' | 'cart'): Promise<CcAvenueCheckoutData> => {
    const json = await apiRequest<{ data: CcAvenueCheckoutData }>('/api/sv/shop/checkout', {
      method: 'POST',
      body: {
        lines: lines.map(({ slug, size, qty }) => ({ slug, size, qty })),
        delivery: { name: buyer.name, mobile: buyer.mobile, a1: buyer.a1, a2: buyer.a2, city: buyer.city, state: buyer.state, pin: buyer.pin },
        source,
      },
    });
    return json.data;
  },
};
