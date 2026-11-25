import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { shopOrderService } from '@/app/api/(features)/sv/shop/controller/shopController';
import { toMemberShopOrder } from '@/app/api/(features)/sv/shop/services/shopOrderService';
import { OrderDetailView } from '../../component/OrderDetailView';
import { OrderDetailSkeleton } from '../../component/ShopSkeletons';
import { orderPageContext } from '../../helper/orderPage.server';
import { SHOP_ROUTES } from '../../content/shop.content';

export const metadata = {
  title: 'Your order – Old Columbans Association',
  description: 'One of your OCA Shop orders: its items, payment and delivery.',
};

type OrderPageProps = {
  params: Promise<{ orderId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/**
 * One order, read on the server for the member who placed it; anyone else's reads as not found.
 * CCAvenue's response lands here with ?placed=1 (the confirmation), and ?error=1 when its result
 * could not be read. A pending order is checked with CCAvenue before it is shown.
 */
async function Order({ params, searchParams }: OrderPageProps) {
  const [{ orderId }, query, { userId, baseUrl }] = await Promise.all([params, searchParams, orderPageContext()]);
  if (!userId) redirect(`/member-signin?redirect=${encodeURIComponent(SHOP_ROUTES.order(orderId))}`);
  const order = await shopOrderService.getForUser(userId, decodeURIComponent(orderId), baseUrl);
  if (!order) notFound();
  return <OrderDetailView order={toMemberShopOrder(order)} placed={query.placed === '1'} error={query.error === '1'} />;
}

export default function OrderPage(props: OrderPageProps) {
  return (
    <div className="page is-active" id="page-order">
      <Suspense fallback={<OrderDetailSkeleton />}>
        <Order {...props} />
      </Suspense>
    </div>
  );
}
