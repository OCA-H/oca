import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { findShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { getShopProducts } from '@/app/api/(features)/sv/shop/services/shopProductService';
import { ProductView } from '../../component/ProductView';
import { ProductSkeleton } from '../../component/ShopSkeletons';

type ProductPageProps = { params: Promise<{ slug: string }> };

/** With cache components, at least one slug must be listed; this one simply renders "not found" if unused. */
const PLACEHOLDER_SLUG = 'columban-polo';

// The products on sale when the site is built prerender with their own titles; one added later in
// the OCA admin console renders on its first visit and is cached from then on.
export async function generateStaticParams() {
  const products = await getShopProducts();
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: PLACEHOLDER_SLUG }];
}

export async function generateMetadata({ params }: ProductPageProps) {
  const product = findShopProduct(await getShopProducts(), (await params).slug);
  return {
    title: `${product?.name ?? 'Shop'} – Old Columbans Association`,
    description: product?.short ?? 'OCA merchandise for members.',
  };
}

async function Product({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = findShopProduct(await getShopProducts(), slug);
  if (!product) notFound();
  return <ProductView product={product} />;
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <div className="page is-active" id="page-product">
      <Suspense fallback={<ProductSkeleton />}>
        <Product params={params} />
      </Suspense>
    </div>
  );
}
