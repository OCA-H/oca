import { CheckoutView } from '../component/CheckoutView';

export const metadata = { title: 'Delivery details – Old Columbans Association' };

export default function CheckoutPage() {
  return (
    <div className="page is-active" id="page-checkout">
      <CheckoutView />
    </div>
  );
}
