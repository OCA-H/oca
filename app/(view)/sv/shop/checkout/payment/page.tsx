import { PaymentView } from '../../component/PaymentView';

export const metadata = { title: 'Payment – Old Columbans Association' };

export default function PaymentPage() {
  return (
    <div className="page is-active" id="page-pay">
      <PaymentView />
    </div>
  );
}
