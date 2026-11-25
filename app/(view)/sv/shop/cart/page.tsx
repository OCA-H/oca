import { CartView } from '../component/CartView';

export const metadata = { title: 'Your cart – Old Columbans Association' };

export default function CartPage() {
  return (
    <div className="page is-active" id="page-cart">
      <CartView />
    </div>
  );
}
