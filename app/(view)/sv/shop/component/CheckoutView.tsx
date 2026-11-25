'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CustomDropdown } from '@/app/(view)/common/component/CustomDropdown';
import { INDIAN_STATES } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { profileService } from '@/app/(view)/sv/profile/services/profile.service';
import { useShop } from '../handler/ShopProvider';
import { normaliseMobile, plural, validateBuyer, type BuyerErrors } from '../helper/shop.helper';
import type { ShopBuyer } from '../services/shop.service';
import { SHOP_ROUTES } from '../content/shop.content';
import { CheckoutSteps, DeliveryNote, OrderSummary, ShopCrumb, usePageArrival } from './ShopParts';
import { CheckoutSkeleton, DeliveryFormSkeleton } from './ShopSkeletons';

type FieldKey = keyof ShopBuyer;

/** [key, label, type, autocomplete, required, full width, hint] */
const FIELDS: [FieldKey, string, string, string, boolean, boolean, string][] = [
  ['name', 'Full name', 'text', 'name', true, true, 'The name we should address the parcel to'],
  ['mobile', 'Mobile number', 'tel', 'tel', true, false, 'Our team will call or message you here'],
  ['email', 'Email', 'email', 'email', true, false, 'Your order confirmation is sent to your account email'],
  ['a1', 'Address line 1', 'text', 'address-line1', true, true, 'House or flat number, building, street'],
  ['a2', 'Address line 2', 'text', 'address-line2', false, true, 'Area, landmark'],
  ['city', 'City', 'text', 'address-level2', true, false, ''],
  ['state', 'State', 'select', 'address-level1', true, false, ''],
  ['pin', 'PIN code', 'text', 'postal-code', true, false, '6 digits'],
];

const EMPTY: ShopBuyer = { name: '', mobile: '', email: '', a1: '', a2: '', city: '', state: '', pin: '' };

export const CheckoutView: React.FC = () => {
  const router = useRouter();
  const { ready, cart, cartCount, direct, buyer, setBuyer } = useShop();
  const [values, setValues] = useState<ShopBuyer>(EMPTY);
  const [errors, setErrors] = useState<BuyerErrors>({});
  const [prefilled, setPrefilled] = useState(false);
  /** True until the profile prefill answers (or fails); the form waits so it does not fill in under the member. */
  const [profileLoading, setProfileLoading] = useState(true);
  const formRef = useRef<HTMLFormElement>(null);
  const lines = direct ? [direct] : cart;
  const heading = usePageArrival('Delivery details', ready && lines.length > 0);

  // Nothing to buy: back to the shop.
  useEffect(() => {
    if (ready && lines.length === 0) router.replace(SHOP_ROUTES.shop);
  }, [ready, lines.length, router]);

  // The details typed earlier in this tab, else the member's profile. The email is always the account's.
  if (ready && !prefilled) {
    setPrefilled(true);
    if (buyer) setValues(buyer);
  }
  useEffect(() => {
    if (!ready) return;
    profileService
      .getProfile()
      .then((p) => {
        const state = (INDIAN_STATES as readonly string[]).find((s) => s.toLowerCase() === p.address.state.trim().toLowerCase()) ?? '';
        const fromProfile: ShopBuyer = {
          name: p.fullName,
          mobile: p.mobile,
          email: p.email,
          a1: p.address.line1,
          a2: [p.address.line2, p.address.line3].filter(Boolean).join(', '),
          city: p.address.city,
          state,
          pin: p.address.zip,
        };
        // Only empty fields are filled, so nothing the member already typed is replaced.
        setValues((v) => {
          const next = { ...v, email: p.email };
          for (const key of Object.keys(fromProfile) as FieldKey[]) if (!next[key]) next[key] = fromProfile[key] ?? '';
          return next;
        });
      })
      .catch(() => undefined)
      .finally(() => setProfileLoading(false));
  }, [ready]);

  // An error clears the moment its field becomes valid. Nothing is checked when a field loses focus,
  // so the Continue button never jumps from under the mouse.
  const change = (key: FieldKey, value: string) => {
    const next = { ...values, [key]: value };
    setValues(next);
    if (errors[key] && !validateBuyer(next)[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateBuyer(values);
    setErrors(found);
    const first = (Object.keys(found) as FieldKey[])[0];
    if (first) {
      // A dropdown's real <select> is hidden: focus its button instead.
      const field = formRef.current?.querySelector<HTMLElement>(`#f_${first}`);
      (field?.closest('.c-dropdown')?.querySelector<HTMLElement>('.c-dropdown-trigger') ?? field)?.focus();
      return;
    }
    const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])) as unknown as ShopBuyer;
    setBuyer({ ...clean, mobile: normaliseMobile(clean.mobile) });
    router.push(SHOP_ROUTES.payment);
  };

  if (!ready || lines.length === 0) return <CheckoutSkeleton />;

  const others = direct ? cartCount : 0;

  return (
    <div className="sp-root">
      <ShopCrumb items={[['Shop', SHOP_ROUTES.shop], ['Delivery details', null]]} />
      <section className="sp-sec tight">
        <div className="wrap">
          <CheckoutSteps current={1} />
          <h1 className="sp-h1" ref={heading} tabIndex={-1}>
            Delivery details
          </h1>
          <p className="sp-sub">Tell us where to send your order.</p>
          <div className="sp-co">
            {profileLoading && !buyer ? (
              <DeliveryFormSkeleton />
            ) : (
            <form className="sp-card-box" ref={formRef} noValidate onSubmit={submit}>
              <h2>Where should we deliver?</h2>
              <div className="sp-fg">
                {FIELDS.map(([key, label, type, auto, required, full, hint]) => {
                  const id = `f_${key}`;
                  const err = errors[key];
                  const readOnly = key === 'email';
                  const describedBy = [hint && `h_${key}`, err && `e_${key}`].filter(Boolean).join(' ') || undefined;
                  return (
                    <div className={`sp-fld${full ? ' full' : ''}${err ? ' bad' : ''}`} key={key}>
                      <label htmlFor={id}>
                        {label}
                        {required ? <i> *</i> : <span className="opt"> (optional)</span>}
                      </label>
                      {type === 'select' ? (
                        <CustomDropdown
                          id={id}
                          name={key}
                          className={`sp-dd sp-dd-lg${err ? ' is-invalid' : ''}`}
                          value={values[key]}
                          onChange={(v) => change(key, v)}
                          options={[...INDIAN_STATES]}
                          placeholder="Select state"
                          ariaLabel={label}
                          searchable
                          required
                        />
                      ) : (
                        <input
                          className={`sp-in${readOnly ? ' sp-ro' : ''}`}
                          id={id}
                          name={key}
                          type={type}
                          autoComplete={auto}
                          inputMode={key === 'mobile' || key === 'pin' ? 'numeric' : undefined}
                          maxLength={key === 'pin' ? 6 : undefined}
                          readOnly={readOnly}
                          value={values[key]}
                          onChange={(e) => change(key, e.target.value)}
                          aria-invalid={err ? true : undefined}
                          aria-describedby={describedBy}
                        />
                      )}
                      {hint && (
                        <p className="sp-hint" id={`h_${key}`}>
                          {readOnly && !values.email ? (
                            <>
                              No email on your account yet. <Link className="sp-link" href="/sv/profile/account">Add one in My Account</Link> to receive your confirmation.
                            </>
                          ) : (
                            hint
                          )}
                        </p>
                      )}
                      {err && (
                        <p className="sp-err" id={`e_${key}`} role="alert">
                          {err}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <DeliveryNote />
              <div className="sp-actions">
                <button type="submit" className="btn btn-primary">
                  Continue to payment
                </button>
                <Link className="sp-link" href={direct ? SHOP_ROUTES.product(direct.slug) : SHOP_ROUTES.cart}>
                  {direct ? 'Back to the product' : 'Back to your cart'}
                </Link>
              </div>
            </form>
            )}
            <div className="sp-side">
              <OrderSummary
                lines={lines}
                change={direct ? { label: 'Change', href: SHOP_ROUTES.product(direct.slug) } : { label: 'Edit cart', href: SHOP_ROUTES.cart }}
              />
              {others > 0 && (
                <p className="sp-other">
                  Buying just this item. Your cart has {plural(others, 'other item', 'other items')}, which are not part of this order.{' '}
                  <Link className="sp-link" href={SHOP_ROUTES.cart}>
                    View cart
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default CheckoutView;
