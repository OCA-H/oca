import { Header, Footer } from '@/app/(view)/common';
import { ShopProvider } from './handler/ShopProvider';
import { ShopArtDefs, ShopToast } from './component/ShopParts';
import './shop.css';

// Every shop page: the site header (its cart icon shows the count on every page), and the member's
// cart shared across shop pages. Protected: proxy.ts sends signed-out visitors of /sv/* to member sign-in (and back
// here afterwards), and /api/sv/shop checks the session again before placing an order.
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <ShopProvider>
      {/* At least the window's height, so a short page (one order, an empty cart) keeps the footer at the bottom. */}
      <div className="sp-shell">
        <Header activeRoute="shop" />
        <main id="app" className="sp-main">
          {children}
        </main>
        <Footer />
      </div>
      <ShopToast />
      <ShopArtDefs />
    </ShopProvider>
  );
}
