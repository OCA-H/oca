import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { SHOP_PRODUCTS, findShopProduct } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { ProductView } from '../../component/ProductView';
import { ProductSkeleton } from '../../component/ShopSkeletons';

type ProductPageProps = { params: Promise<{ slug: string }> };

// Every product is known up front, so each page prerenders with its own title.
export function generateStaticParams() {
  return SHOP_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProductPageProps) {
  const product = findShopProduct((await params).slug);
  return {
    title: `${product?.name ?? 'Shop'} – Old Columbans Association`,
    description: product?.short ?? 'OCA merchandise for members.',
  };
}

async function Product({ params }: ProductPageProps) {
  const { slug } = await params;
  if (!findShopProduct(slug)) notFound();
  return <ProductView slug={slug} />;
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
