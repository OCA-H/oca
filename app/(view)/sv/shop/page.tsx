import { ShopListView } from './component/ShopListView';

export const metadata = {
  title: 'Shop – Old Columbans Association',
  description: 'OCA merchandise for members: polos, tees, hoodies, caps, mugs and more, with the crest.',
};

export default function ShopPage() {
  return (
    <div className="page is-active" id="page-shop">
      <ShopListView />
    </div>
  );
}
