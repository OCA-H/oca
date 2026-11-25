import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { shopOrderService } from '@/app/api/(features)/sv/shop/controller/shopController';
import { toMemberShopOrder } from '@/app/api/(features)/sv/shop/services/shopOrderService';
import { OrderHistoryView } from '../component/OrderHistoryView';
import { OrdersListSkeleton } from '../component/ShopSkeletons';
import { orderPageContext } from '../helper/orderPage.server';
import { SHOP_ROUTES } from '../content/shop.content';

export const metadata = {
  title: 'My orders – Old Columbans Association',
  description: 'Your OCA Shop orders: what you bought, what you paid and where each one has got to.',
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

/** Reads the member's orders on the server: only their own, a page at a time. */
async function Orders({ searchParams }: { searchParams: SearchParams }) {
  const [{ page }, { userId }] = await Promise.all([searchParams, orderPageContext()]);
  if (!userId) redirect(`/member-signin?redirect=${encodeURIComponent(SHOP_ROUTES.orders)}`);
  const result = await shopOrderService.listForUser(userId, Number(typeof page === 'string' ? page : 1));
  return (
    <OrderHistoryView
      orders={result.orders.map(toMemberShopOrder)}
      total={result.total}
      page={result.page}
      pageSize={result.pageSize}
    />
  );
}

export default function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="page is-active" id="page-orders">
      <Suspense fallback={<OrdersListSkeleton />}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
