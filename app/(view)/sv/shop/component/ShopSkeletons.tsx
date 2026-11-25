import React from 'react';

// Loading placeholders for the shop, each shaped like the content it stands in for (same grid,
// same boxes), so the page does not jump when the real content arrives. Plain markup, no hooks:
// they work as Suspense fallbacks on the server and as client placeholders alike.

/** One shimmering block. */
export const Sk: React.FC<{ w?: number | string; h: number | string; r?: number | string; style?: React.CSSProperties; className?: string }> = ({
  w = '100%',
  h,
  r,
  style,
  className,
}) => <span className={`sp-skel${className ? ` ${className}` : ''}`} style={{ width: w, height: h, ...(r !== undefined && { borderRadius: r }), ...style }} />;

/** A few lines of text. */
const Lines: React.FC<{ widths: (number | string)[]; h?: number; gap?: number }> = ({ widths, h = 12, gap = 9 }) => (
  <span style={{ display: 'grid', gap }}>
    {widths.map((w, i) => (
      <Sk key={i} w={w} h={h} r={6} />
    ))}
  </span>
);

const Crumb: React.FC = () => (
  <nav className="crumb" aria-hidden="true">
    <div className="wrap">
      <Sk w={190} h={12} r={6} />
    </div>
  </nav>
);

/** The page title and its lead line. */
const Head: React.FC<{ title?: number; lead?: number }> = ({ title = 220, lead = 340 }) => (
  <div style={{ display: 'grid', gap: 12, marginBottom: 26 }}>
    <Sk w={title} h={34} r={8} />
    <Sk w={lead} h={14} r={6} style={{ maxWidth: '100%' }} />
  </div>
);

/** Delivery details · Payment · Done. */
const Steps: React.FC = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 30 }}>
    {[0, 1, 2].map((i) => (
      <React.Fragment key={i}>
        {i > 0 && <Sk w={40} h={2} r={0} />}
        <Sk w={30} h={30} r="50%" />
        <Sk w={i === 1 ? 64 : 96} h={12} r={6} className="sp-skel-step-t" />
      </React.Fragment>
    ))}
  </div>
);

/** A product card's size and buttons, while the member's cart is read (inside the card's action area). */
export const CardActionsSkeleton: React.FC<{ sized: boolean }> = ({ sized }) => (
  <>
    {sized && (
      <>
        <Sk w={70} h={11} r={6} />
        <Sk h={42} r={6} />
      </>
    )}
    <div className="sp-card-btns" aria-hidden="true">
      <Sk h={38} r={8} />
      <Sk h={38} r={8} />
    </div>
  </>
);

/** The product page: picture, then name, price, sizes, quantity and buttons. */
export const ProductSkeleton: React.FC = () => (
  <div className="sp-root" aria-busy="true" aria-label="Loading the product">
    <Crumb />
    <section className="sp-sec tight">
      <div className="wrap">
        <div className="sp-pdp">
          <Sk h="auto" r="var(--radius-m)" style={{ aspectRatio: '1 / 1' }} />
          <div style={{ display: 'grid', gap: 14 }}>
            <Sk w="70%" h={36} r={8} />
            <Sk w={110} h={26} r={6} />
            <Lines widths={['100%', '92%', '60%']} h={13} />
            <Sk w={60} h={13} r={6} style={{ marginTop: 10 }} />
            <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Sk key={i} w={56} h={48} r={6} />
              ))}
            </span>
            <Sk w={140} h={46} r={6} style={{ marginTop: 8 }} />
            <Sk h={52} r={8} style={{ marginTop: 6 }} />
            <Sk h={52} r={8} />
            <Sk h={76} r="var(--radius-m)" />
          </div>
        </div>
      </div>
    </section>
  </div>
);

/** The cart: rows on the cart's own grid, and the summary beside them. */
export const CartRowsSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="sp-cartgrid" aria-busy="true" aria-label="Loading your cart">
    <div className="sp-card-box sp-ci-box">
      <div className="sp-ci-head" aria-hidden="true">
        <Sk w={40} h={10} r={5} />
        <Sk w={60} h={10} r={5} style={{ justifySelf: 'center' }} />
        <Sk w={40} h={10} r={5} style={{ justifySelf: 'end' }} />
      </div>
      <ul className="sp-ci-list" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => (
          <li className="sp-ci" key={i}>
            <Sk className="sp-ci-thumb" h="auto" r="var(--radius-s)" style={{ aspectRatio: '1 / 1' }} />
            <span className="sp-ci-info" style={{ gap: 8 }}>
              <Sk w="55%" h={15} r={6} />
              <Sk w={80} h={11} r={6} />
              <Sk w={104} h={34} r={6} style={{ marginTop: 4 }} />
            </span>
            <span className="sp-ci-qty">
              <Sk w={96} h={34} r={6} />
            </span>
            <span className="sp-ci-total">
              <Sk className="sp-ci-price" w={60} h={15} r={6} />
              <Sk className="sp-ci-remove" w={64} h={12} r={6} />
            </span>
          </li>
        ))}
      </ul>
    </div>
    <SummarySkeleton />
  </div>
);

/** The order summary card (cart, delivery details, payment). */
export const SummarySkeleton: React.FC<{ items?: number }> = ({ items = 0 }) => (
  <div className="sp-card-box sp-sum" aria-hidden="true" style={{ display: 'grid', gap: 14 }}>
    <Sk w={150} h={20} r={6} />
    {Array.from({ length: items }, (_, i) => (
      <span key={i} style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <Sk w={64} h={64} r="var(--radius-m)" style={{ flex: 'none' }} />
        <span style={{ flex: 1 }}>
          <Lines widths={['70%', '45%']} />
        </span>
        <Sk w={50} h={14} r={6} />
      </span>
    ))}
    {[0, 1].map((i) => (
      <span key={`r${i}`} style={{ display: 'flex', justifyContent: 'space-between' }}>
        <Sk w={90} h={13} r={6} />
        <Sk w={60} h={13} r={6} />
      </span>
    ))}
    <span style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
      <Sk w={60} h={18} r={6} />
      <Sk w={80} h={18} r={6} />
    </span>
    <Sk h={50} r={8} />
  </div>
);

/** The delivery details form: eight fields in the form's own grid. */
export const DeliveryFormSkeleton: React.FC = () => (
  <div className="sp-card-box" aria-hidden="true">
    <Sk w={230} h={20} r={6} style={{ marginBottom: 22 }} />
    <div className="sp-fg">
      {[true, false, false, true, true, false, false, false].map((full, i) => (
        <span key={i} className={`sp-fld${full ? ' full' : ''}`} style={{ gap: 8 }}>
          <Sk w={i % 3 === 0 ? 90 : 120} h={12} r={6} />
          <Sk h={48} r={6} />
        </span>
      ))}
    </div>
    <Sk h={70} r="var(--radius-m)" style={{ marginTop: 26 }} />
    <Sk w={210} h={48} r={8} style={{ marginTop: 26 }} />
  </div>
);

/** Step 1: the page around the form. */
export const CheckoutSkeleton: React.FC = () => (
  <div className="sp-root" aria-busy="true" aria-label="Loading delivery details">
    <Crumb />
    <section className="sp-sec tight">
      <div className="wrap">
        <Steps />
        <Head title={250} lead={260} />
        <div className="sp-co">
          <DeliveryFormSkeleton />
          <div className="sp-side">
            <SummarySkeleton items={2} />
          </div>
        </div>
      </div>
    </section>
  </div>
);

/** Step 2: the pay card and the review beside it. */
export const PaymentSkeleton: React.FC = () => (
  <div className="sp-root" aria-busy="true" aria-label="Loading payment">
    <Crumb />
    <section className="sp-sec tight">
      <div className="wrap">
        <Steps />
        <Head title={230} lead={300} />
        <div className="sp-pay">
          <div className="sp-card-box sp-paybox" aria-hidden="true" style={{ gap: 12 }}>
            <Sk w={52} h={52} r="50%" />
            <Sk w={110} h={11} r={6} />
            <Sk w={150} h={32} r={8} />
            <Sk w={180} h={12} r={6} style={{ marginBottom: 10 }} />
            <Sk h={52} r={8} />
            <span style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 4 }}>
              {[44, 54, 86, 64].map((w, i) => (
                <Sk key={i} w={w} h={26} r={100} />
              ))}
            </span>
            <Sk w={240} h={12} r={6} style={{ marginTop: 14, maxWidth: '100%' }} />
          </div>
          <div style={{ display: 'grid', gap: 18 }} aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <Sk w={32} h={32} r="50%" style={{ flex: 'none' }} />
                <span style={{ flex: 1 }}>
                  <Lines widths={['55%', '85%']} />
                </span>
              </span>
            ))}
            <SummarySkeleton items={2} />
          </div>
        </div>
      </div>
    </section>
  </div>
);

/** One order card in My Orders. */
const OrderCardSkeleton: React.FC = () => (
  <li className="sp-order" aria-hidden="true">
    <div className="sp-order-top">
      <span style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
        {[0, 1, 2].map((i) => (
          <span key={i} style={{ display: 'grid', gap: 6 }}>
            <Sk w={44} h={9} r={5} />
            <Sk w={i === 2 ? 130 : 80} h={13} r={6} />
          </span>
        ))}
      </span>
      <Sk w={96} h={26} r={100} style={{ marginLeft: 'auto' }} />
    </div>
    <div className="sp-order-body">
      <div className="sp-order-items">
        <span className="sp-thumbs">
          <Sk w={60} h={60} r="var(--radius-m)" />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <Lines widths={['60%', '40%']} h={13} />
        </span>
      </div>
      <div className="sp-order-acts">
        <Sk w={104} h={36} r={8} />
        <Sk w={96} h={36} r={8} />
      </div>
    </div>
  </li>
);

/** My Orders: the heading and a few order cards. */
export const OrdersListSkeleton: React.FC = () => (
  <div className="sp-root" aria-busy="true" aria-label="Loading your orders">
    <Crumb />
    <section className="sp-sec tight">
      <div className="wrap">
        <Head title={180} lead={330} />
        <ul className="sp-orders">
          {[0, 1, 2].map((i) => (
            <OrderCardSkeleton key={i} />
          ))}
        </ul>
      </div>
    </section>
  </div>
);

/** One order: heading, delivery tracker, items, and the address and payment cards. */
export const OrderDetailSkeleton: React.FC = () => (
  <div className="sp-root" aria-busy="true" aria-label="Loading your order">
    <Crumb />
    <section className="sp-sec tight">
      <div className="wrap">
        <div className="sp-od-head">
          <Sk w={300} h={34} r={8} style={{ maxWidth: '70%' }} />
          <Sk w={96} h={26} r={100} />
        </div>
        <span style={{ display: 'flex', gap: 22, flexWrap: 'wrap', margin: '6px 0 26px' }}>
          <Sk w={190} h={13} r={6} />
          <Sk w={60} h={13} r={6} />
          <Sk w={90} h={13} r={6} />
        </span>
        <div className="sp-od">
          <div className="sp-od-main" aria-hidden="true">
            <div className="sp-card-box">
              <Sk w={90} h={18} r={6} style={{ marginBottom: 20 }} />
              <div className="sp-track">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} style={{ display: 'grid', justifyItems: 'center', gap: 8 }}>
                    <Sk w={32} h={32} r="50%" />
                    <Sk w={56} h={11} r={6} />
                  </span>
                ))}
              </div>
            </div>
            <div className="sp-card-box" style={{ display: 'grid', gap: 14 }}>
              <Sk w={70} h={18} r={6} />
              {[0, 1].map((i) => (
                <span key={i} style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                  <Sk w={64} h={64} r="var(--radius-m)" style={{ flex: 'none' }} />
                  <span style={{ flex: 1 }}>
                    <Lines widths={['55%', '35%']} />
                  </span>
                  <Sk w={56} h={14} r={6} />
                </span>
              ))}
              <Sk h={70} r={8} />
            </div>
          </div>
          <div className="sp-od-side" aria-hidden="true">
            <div className="sp-card-box" style={{ display: 'grid', gap: 12 }}>
              <Sk w={120} h={18} r={6} />
              <Lines widths={['50%', '80%', '65%', '45%']} h={13} />
            </div>
            <div className="sp-card-box" style={{ display: 'grid', gap: 12 }}>
              <Sk w={90} h={18} r={6} />
              <Lines widths={['100%', '100%', '100%']} h={13} gap={14} />
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
);
