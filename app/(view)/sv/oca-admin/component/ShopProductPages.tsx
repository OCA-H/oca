'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MAX_PRODUCT_IMAGES, SHOP_ART_KINDS, SIZE_CHARTS, SIZE_CHART_NAMES, type ShopArtKind } from '@/app/api/(features)/sv/shop/catalog/shopCatalog';
import { CREST_MASK_SRC, productArtSvg } from '@/app/(view)/sv/shop/helper/productArt';
import { ApiError } from '@/app/(view)/common/services/api.service';
import { adminService, type AdminShopProduct, type ShopProductInput } from '@/app/(view)/sv/admin/services';
import { OaSelect, OaRadio } from './OaSelect';
import { OaIcon } from './OaIcon';
import { Back, DataTable, money, PageHead, TableSkeleton, type Column } from './OaUi';
import type { OaContext } from './oaContext';

// The shop's range in the OCA admin console: #shop-products lists every product (hidden ones too),
// #shop-products/new adds one and #shop-products/<id> edits one, photos included. Photos upload as
// soon as they are chosen and are kept once the product is saved. Every save refreshes the shop.

const ROUTE = 'shop-products';
const REQ = <span className="req"> *</span>;
const SHOP_PRODUCT_PATH = (slug: string) => `/sv/shop/products/${encodeURIComponent(slug)}`;
const IMAGE_TYPES = /^image\/(jpeg|png|webp)$/;
const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.');

const KIND_LABELS: Record<ShopArtKind, string> = {
  tee: 'T-shirt',
  polo: 'Polo',
  hoodie: 'Hoodie',
  cap: 'Cap',
  tie: 'Tie',
  tote: 'Tote bag',
  mug: 'Mug',
  bottle: 'Bottle',
  notebook: 'Notebook',
  cufflinks: 'Cufflinks',
  keychain: 'Keychain',
};

/** "Columban Polo · Regular fit", or the product's unit. */
const sizingText = (p: AdminShopProduct) =>
  p.chart && p.chart in SIZE_CHARTS ? `S–XXL · ${SIZE_CHARTS[p.chart as keyof typeof SIZE_CHARTS].fit}` : p.unit || 'One size';

/** The crest mask the drawings use (the shop layout renders the same one). */
const ArtDefs: React.FC = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
    <defs>
      <mask id="ocaM" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1" style={{ maskType: 'luminance' }}>
        <image href={CREST_MASK_SRC} x="0" y="0" width="1" height="1" preserveAspectRatio="none" />
      </mask>
    </defs>
  </svg>
);

/** A product's main photo, or its drawing when it has none. */
const Picture: React.FC<{ images: string[]; kind: string; color: string; crest?: boolean }> = ({ images, kind, color, crest }) =>
  images[0] ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={images[0]} alt="" loading="lazy" />
  ) : (
    <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: productArtSvg(kind as ShopArtKind, color, crest ? 'gold' : undefined) }} />
  );

const StatusPills: React.FC<{ p: Pick<AdminShopProduct, 'active' | 'soldOut'> }> = ({ p }) => (
  <span className="so-pills-inline">
    {!p.active ? <span className="so-pill so-off">Hidden</span> : p.soldOut ? <span className="so-pill so-wait">Sold out</span> : <span className="so-pill so-ok">On sale</span>}
  </span>
);

/* ================================== list ================================== */

const ShopProductsList: React.FC<{ ctx: OaContext }> = ({ ctx }) => {
  const [products, setProducts] = useState<AdminShopProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    adminService.listShopProducts().then(
      (list) => {
        if (!live) return;
        setProducts(list);
        setError(null);
      },
      (e) => live && setError(errorText(e))
    );
    return () => {
      live = false;
    };
  }, [reload]);

  const remove = (p: AdminShopProduct) =>
    ctx.ask({
      title: `Delete ${p.name}?`,
      body: (
        <p>
          It leaves the shop straight away and its photos are deleted. Orders already placed keep their own copy of it. To take it off sale for a while instead,
          edit it and untick <b>Show in the shop</b>.
        </p>
      ),
      okLabel: 'Delete product',
      danger: true,
      onOk: async () => {
        try {
          const res = await adminService.deleteShopProduct(p.id);
          ctx.msg(res.message ?? `${p.name} has been deleted.`);
          setReload((n) => n + 1);
        } catch (e) {
          ctx.msg(errorText(e), 'danger');
        }
      },
    });

  const cols: Column<AdminShopProduct>[] = [
    {
      label: 'Product',
      primary: true,
      cell: (p) => (
        <span className="sp-adm-prod">
          <span className="sp-adm-thumb">
            <Picture images={p.images} kind={p.kind} color={p.color} crest={p.crest === 'gold'} />
          </span>
          <span className="so-two">
            <b>{p.name}</b>
            <small>{p.images.length ? `${p.images.length} photo${p.images.length === 1 ? '' : 's'}` : 'No photo: drawing shown'}</small>
          </span>
        </span>
      ),
      sort: (p) => p.name.toLowerCase(),
    },
    { label: 'Price', cell: (p) => money(p.price), sort: (p) => p.price },
    { label: 'Size', cell: (p) => sizingText(p), wrap: true },
    { label: 'Status', cell: (p) => <StatusPills p={p} /> },
    { label: 'Order', cell: (p) => p.sortOrder, sort: (p) => p.sortOrder },
    {
      label: 'Actions',
      cell: (p) => (
        <span className="sp-adm-acts">
          <a className="btn btn-default btn-sm" href={`#${ROUTE}/${p.id}`}>
            Edit
          </a>
          {p.active && (
            <a className="btn btn-default btn-sm" href={SHOP_PRODUCT_PATH(p.slug)} target="_blank" rel="noreferrer">
              View
            </a>
          )}
          <button type="button" className="btn btn-default btn-sm sp-adm-del" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}>
            Delete
          </button>
        </span>
      ),
    },
  ];

  return (
    <>
      <ArtDefs />
      <PageHead title="Shop Products">
        <a className="btn btn-primary" href={`#${ROUTE}/new`}>
          <OaIcon name="plus" /> Add product
        </a>
      </PageHead>
      <p className="hint sp-adm-intro">
        What members see in the OCA Shop, in this order. Changes show in the shop as soon as you save. Hidden products stay here but are not shown or sold.
      </p>
      {error ? (
        <div className="state">
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => setReload((n) => n + 1)}>
            Try again
          </button>
        </div>
      ) : !products ? (
        <TableSkeleton cols={6} rows={6} />
      ) : products.length === 0 ? (
        <div className="state">
          <h2>No products yet</h2>
          <p>Add the first product, with its photos, price and sizes.</p>
          <a className="btn btn-primary" href={`#${ROUTE}/new`}>
            Add product
          </a>
        </div>
      ) : (
        <DataTable cols={cols} rows={products} rowKey={(p) => p.id} />
      )}
    </>
  );
};

/* ================================== form ================================== */

type FormState = Omit<ShopProductInput, 'about'> & { about: string };
type Errors = Partial<Record<keyof ShopProductInput, string>>;

const emptyForm = (): FormState => ({
  name: '',
  slug: '',
  price: '',
  short: '',
  about: '',
  care: '',
  images: [],
  kind: 'tee',
  color: '#0F5E2D',
  crest: false,
  chart: '',
  unit: '',
  soldOut: false,
  active: true,
  sortOrder: '',
});

const formOf = (p: AdminShopProduct): FormState => ({
  name: p.name,
  slug: p.slug,
  price: String(p.price),
  short: p.short,
  about: p.about.join('\n'),
  care: p.care,
  images: p.images,
  kind: p.kind,
  color: p.color,
  crest: p.crest === 'gold',
  chart: p.chart ?? '',
  unit: p.unit ?? '',
  soldOut: Boolean(p.soldOut),
  active: p.active,
  sortOrder: String(p.sortOrder),
});

/** "Crest Mug (Blue)" → "crest-mug-blue", as the server makes it. */
const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');

interface Uploading {
  key: number;
  name: string;
  preview: string;
}

const ProductForm: React.FC<{ ctx: OaContext; product: AdminShopProduct | null }> = ({ ctx, product }) => {
  const isNew = !product;
  const [v, setV] = useState<FormState>(() => (product ? formOf(product) : emptyForm()));
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<Uploading[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadKey = useRef(0);
  const { setDirty } = ctx;

  useEffect(() => () => setDirty(false), [setDirty]);

  const patch = (changes: Partial<FormState>) => {
    setV((old) => ({ ...old, ...changes }));
    setErrors((old) => {
      const next = { ...old };
      for (const k of Object.keys(changes)) delete next[k as keyof Errors];
      return next;
    });
    setDirty(true);
  };
  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => patch({ [key]: e.target.value } as Partial<FormState>);

  const err = (key: keyof Errors) =>
    errors[key] ? (
      <p className="ferr" id={`sp-err-${key}`}>
        {errors[key]}
      </p>
    ) : null;
  const invalid = (key: keyof Errors) => (errors[key] ? { 'aria-invalid': true as const, 'aria-describedby': `sp-err-${key}` } : {});

  /* ------------------------------ photos ------------------------------ */

  const addFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    const room = MAX_PRODUCT_IMAGES - v.images.length - uploading.length;
    if (room <= 0) {
      setErrors((old) => ({ ...old, images: `A product can have at most ${MAX_PRODUCT_IMAGES} photos. Remove one to add another.` }));
      return;
    }
    const problems: string[] = [];
    const accepted = list.filter((file) => {
      if (!IMAGE_TYPES.test(file.type)) problems.push(`${file.name}: please choose a JPG, PNG or WEBP photo.`);
      else if (file.size > IMAGE_MAX_BYTES) problems.push(`${file.name}: please choose a photo under 10 MB.`);
      else return true;
      return false;
    });
    if (accepted.length > room) problems.push(`Only ${room} more photo${room === 1 ? '' : 's'} can be added (${MAX_PRODUCT_IMAGES} at most).`);
    setErrors((old) => ({ ...old, images: problems.length ? problems.join(' ') : undefined }));

    for (const file of accepted.slice(0, room)) {
      const item: Uploading = { key: ++uploadKey.current, name: file.name, preview: URL.createObjectURL(file) };
      setUploading((old) => [...old, item]);
      setDirty(true);
      adminService
        .uploadShopProductImage(file)
        .then(
          (url) => setV((old) => ({ ...old, images: [...old.images, url] })),
          (e) => setErrors((old) => ({ ...old, images: `${file.name}: ${errorText(e)}` }))
        )
        .finally(() => {
          URL.revokeObjectURL(item.preview);
          setUploading((old) => old.filter((u) => u.key !== item.key));
        });
    }
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= v.images.length) return;
    const next = [...v.images];
    const [img] = next.splice(from, 1);
    next.splice(to, 0, img);
    patch({ images: next });
  };
  const removeImage = (index: number) => patch({ images: v.images.filter((_, i) => i !== index) });

  /* ------------------------------ save ------------------------------ */

  /** Saves once the admin confirms: the shop shows the product as soon as it is saved. */
  const save = async (input: ShopProductInput, form: HTMLFormElement) => {
    setBusy(true);
    try {
      const res = isNew ? await adminService.createShopProduct(input) : await adminService.updateShopProduct(product.id, input);
      setDirty(false);
      ctx.go(ROUTE);
      ctx.msg(
        <>
          {res.message ?? 'Saved.'}{' '}
          {res.data.active && (
            <a href={SHOP_PRODUCT_PATH(res.data.slug)} target="_blank" rel="noreferrer">
              View it in the shop
            </a>
          )}
        </>
      );
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length) {
        setErrors(error.fields as Errors);
        ctx.msg(error.message, 'danger');
        setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      } else ctx.msg(errorText(error), 'danger');
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (uploading.length) {
      ctx.msg('Please wait for the photos to finish uploading.', 'warning');
      return;
    }
    const form = e.currentTarget;
    const input: ShopProductInput = {
      ...v,
      about: v.about
        .split('\n')
        .map((line) => line.replace(/^\s*[-•*]\s*/, '').trim())
        .filter(Boolean),
      slug: isNew ? (slugTouched ? v.slug : slugify(v.name)) : v.slug,
    };
    const name = v.name.trim() || 'this product';
    const live = v.active
      ? v.soldOut
        ? 'It will show in the shop as sold out straight away.'
        : 'Members will see it in the shop straight away.'
      : 'It will be saved hidden, so members will not see it.';
    ctx.ask({
      title: isNew ? `Add ${name} to the shop?` : `Save changes to ${name}?`,
      body: isNew ? live : `${live} Orders already placed keep the name and price they were bought at.`,
      okLabel: isNew ? 'Add product' : 'Save changes',
      cancelLabel: 'Keep editing',
      onOk: () => save(input, form),
    });
  };

  const remove = () =>
    product &&
    ctx.ask({
      title: `Delete ${product.name}?`,
      body: 'It leaves the shop straight away and its photos are deleted. Orders already placed keep their own copy of it.',
      okLabel: 'Delete product',
      danger: true,
      onOk: async () => {
        try {
          const res = await adminService.deleteShopProduct(product.id);
          setDirty(false);
          ctx.go(ROUTE);
          ctx.msg(res.message ?? `${product.name} has been deleted.`);
        } catch (e) {
          ctx.msg(errorText(e), 'danger');
        }
      },
    });

  const shownSlug = isNew ? (slugTouched ? v.slug : slugify(v.name)) : v.slug;
  const sized = Boolean(v.chart);

  return (
    <form id={isNew ? 'createForm' : 'editForm'} onSubmit={submit} noValidate className="sp-adm-form">
      <ArtDefs />

      {/* ------------------------------ details ------------------------------ */}
      <div className="card fcard">
        <h2 className="sp-adm-h">Details</h2>
        <div className="fgrid">
          <label className="fld span2">
            <span>Name{REQ}</span>
            <input className="form-control" value={v.name} onChange={set('name')} maxLength={120} placeholder="e.g. Columban Polo" {...invalid('name')} />
            {err('name')}
          </label>
          <label className="fld">
            <span>Price (₹){REQ}</span>
            <input className="form-control" inputMode="numeric" value={v.price} onChange={set('price')} placeholder="e.g. 1099" {...invalid('price')} />
            {err('price') ?? <p className="hint">Whole rupees, everything included.</p>}
          </label>
          {isNew ? (
            <label className="fld span2">
              <span>Web address</span>
              <input
                className="form-control"
                value={shownSlug}
                onChange={(e) => {
                  setSlugTouched(true);
                  patch({ slug: e.target.value.toLowerCase() });
                }}
                maxLength={60}
                placeholder="made from the name"
                spellCheck={false}
                {...invalid('slug')}
              />
              {err('slug') ?? (
                <p className="hint">
                  The page will be at /sv/shop/products/<b>{shownSlug || '…'}</b>. It cannot be changed later.
                </p>
              )}
            </label>
          ) : (
            <div className="fld span2">
              <span className="lbl">Web address</span>
              <p className="sp-adm-slug">
                <a href={SHOP_PRODUCT_PATH(v.slug)} target="_blank" rel="noreferrer">
                  /sv/shop/products/{v.slug}
                </a>
              </p>
              <p className="hint">Carts and past orders point at this address, so it stays as it is.</p>
            </div>
          )}
          <label className="fld">
            <span>Display order</span>
            <input className="form-control" inputMode="numeric" value={v.sortOrder} onChange={set('sortOrder')} placeholder="0" {...invalid('sortOrder')} />
            {err('sortOrder') ?? <p className="hint">Lower numbers come first in the shop.</p>}
          </label>
          <label className="fld span2 sp-adm-full">
            <span>Short description{REQ}</span>
            <textarea className="form-control" rows={3} value={v.short} onChange={set('short')} maxLength={400} placeholder="The line or two shown under the price." {...invalid('short')} />
            {err('short') ?? <p className="hint">{v.short.length}/400 characters.</p>}
          </label>
          <label className="fld span2 sp-adm-full">
            <span>About this product</span>
            <textarea
              className="form-control"
              rows={4}
              value={v.about}
              onChange={set('about')}
              placeholder={'One point per line, e.g.\nSoft cotton piqué, regular fit\nCrest embroidered on the left chest'}
              {...invalid('about')}
            />
            {err('about') ?? <p className="hint">One point per line; each shows as a bullet. Up to 10.</p>}
          </label>
          <label className="fld span2 sp-adm-full">
            <span>Care instructions</span>
            <textarea className="form-control" rows={2} value={v.care} onChange={set('care')} maxLength={600} placeholder="e.g. Machine wash cold. Do not bleach." {...invalid('care')} />
            {err('care')}
          </label>
        </div>
      </div>

      {/* ------------------------------ photos ------------------------------ */}
      <div className="card fcard">
        <h2 className="sp-adm-h">Photos</h2>
        <p className="hint sp-adm-sub">
          JPG, PNG or WEBP, up to 10 MB each, at most {MAX_PRODUCT_IMAGES}. The first photo is the main picture in the shop; square photos look best. Without a
          photo, the shop shows the drawing set below.
        </p>
        <div
          className={`sp-adm-photos${dragOver ? ' is-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
          }}
          {...invalid('images')}
        >
          {v.images.map((src, i) => (
            <figure className="sp-adm-photo" key={src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Photo ${i + 1}`} />
              {i === 0 && <span className="sp-adm-main">Main</span>}
              <figcaption>
                <button type="button" onClick={() => moveImage(i, i - 1)} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`} title="Move earlier">
                  ←
                </button>
                {i > 0 && (
                  <button type="button" onClick={() => moveImage(i, 0)} aria-label={`Make photo ${i + 1} the main photo`} title="Make main">
                    ★
                  </button>
                )}
                <button type="button" onClick={() => moveImage(i, i + 1)} disabled={i === v.images.length - 1} aria-label={`Move photo ${i + 1} later`} title="Move later">
                  →
                </button>
                <button type="button" className="sp-adm-x" onClick={() => removeImage(i)} aria-label={`Remove photo ${i + 1}`} title="Remove">
                  ✕
                </button>
              </figcaption>
            </figure>
          ))}
          {uploading.map((u) => (
            <figure className="sp-adm-photo is-loading" key={u.key} aria-label={`Uploading ${u.name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u.preview} alt="" />
              <span className="sp-adm-up">
                <span className="spin" aria-hidden="true" /> Uploading…
              </span>
            </figure>
          ))}
          {v.images.length + uploading.length < MAX_PRODUCT_IMAGES && (
            <button type="button" className="sp-adm-add" onClick={() => fileInput.current?.click()}>
              <OaIcon name="plus" />
              <span>Upload photos</span>
              <small>or drop them here</small>
            </button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
        {v.images.length > MAX_PRODUCT_IMAGES && !errors.images && (
          <p className="ferr" role="alert">
            This product has {v.images.length} photos; the shop shows {MAX_PRODUCT_IMAGES} at most. Please remove {v.images.length - MAX_PRODUCT_IMAGES} before saving.
          </p>
        )}
        {err('images')}
      </div>

      {/* ------------------------------ sizes ------------------------------ */}
      <div className="card fcard">
        <h2 className="sp-adm-h">Sizes</h2>
        <div className="fgrid">
          <div className="fld span2 sp-adm-full">
            <span className="lbl">How is it sold?</span>
            <div className="sp-adm-radios" role="radiogroup" aria-label="How is it sold?">
              <OaRadio name="sizing" label="In sizes (S, M, L, XL, XXL)" checked={sized} onChange={() => patch({ chart: v.chart || SIZE_CHART_NAMES[0] })} />
              <OaRadio name="sizing" label="One size" checked={!sized} onChange={() => patch({ chart: '' })} />
            </div>
          </div>
          {sized ? (
            <div className="fld span2">
              <span className="lbl">Size chart{REQ}</span>
              <OaSelect
                value={v.chart}
                onChange={(chart) => patch({ chart })}
                placeholder="Choose a size chart"
                ariaLabel="Size chart"
                options={SIZE_CHART_NAMES.map((name) => ({ value: name, label: `${SIZE_CHARTS[name].title} – ${SIZE_CHARTS[name].fit}` }))}
                invalid={!!errors.chart}
                describedBy={errors.chart ? 'sp-err-chart' : undefined}
              />
              {err('chart') ?? <p className="hint">Members choose a size and can open this chart from the product.</p>}
            </div>
          ) : (
            <label className="fld span2">
              <span>Size or capacity</span>
              <input className="form-control" value={v.unit} onChange={set('unit')} maxLength={60} placeholder="e.g. 325 ml, A5, Adjustable, fits most" {...invalid('unit')} />
              {err('unit') ?? <p className="hint">Shown as the product&apos;s size, and on orders.</p>}
            </label>
          )}
        </div>
      </div>

      {/* ------------------------------ drawing ------------------------------ */}
      <div className="card fcard">
        <h2 className="sp-adm-h">Drawing</h2>
        <p className="hint sp-adm-sub">Shown instead of a photo while the product has none.</p>
        <div className="sp-adm-art">
          <div className="sp-adm-artprev" aria-label="Drawing preview" role="img">
            <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: productArtSvg(v.kind as ShopArtKind, v.color, v.crest ? 'gold' : undefined) }} />
          </div>
          <div className="fgrid">
            <div className="fld">
              <span className="lbl">Drawing{REQ}</span>
              <OaSelect
                value={v.kind}
                onChange={(kind) => patch({ kind })}
                placeholder="Choose a drawing"
                ariaLabel="Drawing"
                options={SHOP_ART_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))}
                invalid={!!errors.kind}
                describedBy={errors.kind ? 'sp-err-kind' : undefined}
              />
              {err('kind')}
            </div>
            <label className="fld">
              <span>Colour{REQ}</span>
              <span className="sp-adm-color">
                <input type="color" value={/^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#0F5E2D'} onChange={(e) => patch({ color: e.target.value.toUpperCase() })} aria-label="Pick a colour" />
                <input className="form-control" value={v.color} onChange={set('color')} maxLength={7} spellCheck={false} {...invalid('color')} />
              </span>
              {err('color')}
            </label>
            <div className="fld">
              <span className="lbl">Crest</span>
              <label className="check-line">
                <input type="checkbox" checked={v.crest} onChange={(e) => patch({ crest: e.target.checked })} />
                Gold crest (for dark colours)
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------------------ availability ------------------------------ */}
      <div className="card fcard">
        <h2 className="sp-adm-h">Availability</h2>
        <div className="sp-adm-checks">
          <label className="check-line">
            <input type="checkbox" checked={v.active} onChange={(e) => patch({ active: e.target.checked })} />
            <span>
              <b>Show in the shop</b>
              <small>Untick to hide it without deleting it.</small>
            </span>
          </label>
          <label className="check-line">
            <input type="checkbox" checked={v.soldOut} onChange={(e) => patch({ soldOut: e.target.checked })} />
            <span>
              <b>Sold out</b>
              <small>Still shown, but members cannot buy it.</small>
            </span>
          </label>
        </div>
        {/* Delete on the left, away from Save on the right; both ask first. */}
        <div className="factions sp-adm-bar">
          {!isNew && (
            <button type="button" className="btn btn-danger sp-adm-delete" onClick={remove} disabled={busy}>
              Delete product
            </button>
          )}
          <a href={`#${ROUTE}`} className="btn btn-default sp-adm-cancel">
            Cancel
          </a>
          <button type="submit" className="btn btn-primary sp-adm-save" disabled={busy || uploading.length > 0}>
            {busy ? 'Saving…' : uploading.length ? 'Uploading photos…' : isNew ? 'Add product' : 'Save changes'}
          </button>
        </div>
      </div>
    </form>
  );
};

/* ================================== pages ================================== */

const EditProduct: React.FC<{ ctx: OaContext; id: number }> = ({ ctx, id }) => {
  const [state, setState] = useState<{ product: AdminShopProduct | null; error: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    adminService.getShopProduct(id).then(
      (product) => live && setState({ product, error: null }),
      (e) => live && setState({ product: null, error: e instanceof ApiError && e.status === 404 ? null : errorText(e) })
    );
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <>
      <Back to={ROUTE} label="Back to Shop Products" />
      <PageHead title={state?.product ? `Edit ${state.product.name}` : 'Edit product'} />
      {!state ? (
        <div className="state" style={{ minHeight: 220 }} role="status">
          <span className="spin" aria-hidden="true" />
          <p>Loading the product…</p>
        </div>
      ) : state.product ? (
        <ProductForm ctx={ctx} product={state.product} />
      ) : (
        <div className="state">
          <h2>{state.error ? 'We could not load this product' : 'There is no such product'}</h2>
          <p>{state.error ?? 'It may have been deleted.'}</p>
          <a className="btn btn-primary" href={`#${ROUTE}`}>
            Back to Shop Products
          </a>
        </div>
      )}
    </>
  );
};

export const ShopProductsPage: React.FC<{ ctx: OaContext }> = ({ ctx }) => {
  if (ctx.id === 'new') {
    return (
      <>
        <Back to={ROUTE} label="Back to Shop Products" />
        <PageHead title="Add a product" />
        <ProductForm ctx={ctx} product={null} />
      </>
    );
  }
  if (ctx.id) return <EditProduct ctx={ctx} id={Number(ctx.id)} />;
  return <ShopProductsList ctx={ctx} />;
};
