'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminContent } from '@/app/(view)/sv/admin/content';
import { useConfirmPayment, useOrderActions, usePagedList } from '@/app/(view)/sv/admin/handler';
import { adminHelper } from '@/app/(view)/sv/admin/helper';
import { adminService, type AdminShopOrder, type ListQuery, type ShopRefundMethod } from '@/app/(view)/sv/admin/services';
import { DataTable, Ff, money, PageHead, Pager, plural, TableSkeleton, type Column } from './OaUi';
import { OaIcon } from './OaIcon';
import { Field, OrderDialog, STATUS_LABEL, StatusFilter } from './OrderPages';
import type { OaContext } from './oaContext';

// The shop's orders in the OCA admin console. The list stays to one line per order (who, what, how
// much, where it has got to); everything else, and every action, is on the order's own page,
// #shop-orders/<order number>.

const pay = adminContent.payments;
const ROUTE = 'shop-orders';

type Delivery = Exclude<AdminShopOrder['deliveryStatus'], 'cancelled'>;
const DELIVERY: { value: Delivery; label: string; hint: string }[] = [
  { value: 'processing', label: 'To ship', hint: 'Paid, being packed' },
  { value: 'shipped', label: 'Shipped', hint: 'On its way' },
  { value: 'delivered', label: 'Delivered', hint: 'Received' },
];
const DELIVERY_CLASS: Record<AdminShopOrder['deliveryStatus'], string> = { processing: 'so-pill so-wait', shipped: 'so-pill so-go', delivered: 'so-pill so-ok', cancelled: 'so-pill so-off' };
const deliveryLabel = (d: AdminShopOrder['deliveryStatus']) => (d === 'cancelled' ? 'Cancelled' : DELIVERY.find((x) => x.value === d)?.label ?? d);

const PAY_LABEL: Record<string, string> = { paid: 'Paid', pending: 'Pending', failed: 'Failed', cancelled: 'Cancelled', rejected: 'Rejected' };

/** "Columban Polo + 3 more". */
const itemsLine = (o: AdminShopOrder) => (o.items.length > 1 ? `${o.items[0].name} + ${o.items.length - 1} more` : o.items[0]?.name ?? '');
/** "S", "325 ml". */
const option = (i: AdminShopOrder['items'][number]) => i.size ?? i.unit ?? '';
/** CCAvenue's "Unified Payments" is UPI to everyone else. */
const payMode = (m: string | null) => {
  const v = adminHelper.gatewayValue(m);
  return v === 'Unified Payments' ? 'UPI' : v;
};

const PaymentPill: React.FC<{ status: string }> = ({ status }) => <span className={STATUS_LABEL[status] ?? 'label-muted'}>{PAY_LABEL[status] ?? status}</span>;
const DeliveryPill: React.FC<{ order: AdminShopOrder }> = ({ order }) =>
  order.status === 'paid' ? (
    <span className="so-pills-inline">
      <span className={DELIVERY_CLASS[order.deliveryStatus]}>{deliveryLabel(order.deliveryStatus)}</span>
      {order.refundStatus === 'refunded' && <span className="so-pill so-off">Refunded</span>}
    </span>
  ) : (
    <span className="so-dash">—</span>
  );

/* ================================== list ================================== */

const loadOrders = (query: ListQuery) => adminService.listShopOrders(query);

const ShopOrdersList: React.FC<{ ctx: OaContext }> = ({ ctx }) => {
  const { list, error, isLoading, setPage, status, setStatus, search, setSearch, reload } = usePagedList(loadOrders, true);
  const rows = list?.data ?? [];
  const summary = list?.summary;
  const pages = list ? Math.max(1, Math.ceil(list.total / list.pageSize)) : 1;
  const from = list && list.total ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = list ? Math.min(list.total, list.page * list.pageSize) : 0;
  const open = (o: AdminShopOrder) => ctx.go(ROUTE, o.orderId);

  const cols: Column<AdminShopOrder>[] = [
    {
      label: 'Customer',
      primary: true,
      cell: (o) => (
        <span className="so-two">
          <b>{o.fullName}</b>
          <small>{o.mobile}</small>
        </span>
      ),
    },
    {
      label: 'Order',
      cell: (o) => (
        <span className="so-two">
          <span className="so-mono">{o.orderId}</span>
          <small>{adminHelper.formatSaved(o.createdAt)}</small>
        </span>
      ),
    },
    {
      label: 'Items',
      cell: (o) => (
        <span className="so-two">
          <b>{plural(o.itemCount, 'item', 'items')}</b>
          <small className="so-trunc">{itemsLine(o)}</small>
        </span>
      ),
    },
    { label: 'Amount', cell: (o) => <b>{money(o.amount)}</b> },
    { label: 'Payment', cell: (o) => <PaymentPill status={o.status} /> },
    { label: 'Delivery', cell: (o) => <DeliveryPill order={o} /> },
    {
      label: '',
      cell: (o) => (
        <button type="button" className="btn btn-default btn-sm so-view" onClick={() => open(o)} aria-label={`View order ${o.orderId}`}>
          View <span aria-hidden="true">→</span>
        </button>
      ),
    },
  ];

  return (
    <>
      <PageHead title="Shop Orders">
        <form className="filters" onSubmit={(e) => e.preventDefault()} role="search">
          <Ff label="Search" grow>
            <span className="ord-search">
              <span className="sbox">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Name, email, mobile, city or order number"
                  data-k="q"
                  value={search}
                  autoComplete="off"
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button type="button" className="sclear" aria-label="Clear the search" onClick={() => setSearch('')}>
                  ×
                </button>
              </span>
              <StatusFilter value={status} onChange={setStatus} summary={summary} />
            </span>
          </Ff>
        </form>
      </PageHead>

      {summary && (
        <div className="so-stats">
          <div>
            <span>Received</span>
            <b>{money(summary.paidAmount)}</b>
            <small>{plural(summary.counts.paid, 'paid order', 'paid orders')}</small>
          </div>
          <div className={summary.toShip ? 'is-hot' : undefined}>
            <span>To ship</span>
            <b>{summary.toShip}</b>
            <small>paid, not yet sent</small>
          </div>
          <div>
            <span>Shipped</span>
            <b>{summary.shipped}</b>
            <small>{summary.delivered} delivered</small>
          </div>
          <div>
            <span>Awaiting payment</span>
            <b>{summary.counts.pending}</b>
            <small>{summary.counts.failed + summary.counts.cancelled + summary.counts.rejected} failed or closed</small>
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-danger" role="alert">
          <div>
            {error}{' '}
            <button type="button" className="linkbtn" onClick={reload}>
              Try again
            </button>
          </div>
        </div>
      )}

      {!list && !error ? (
        <TableSkeleton cols={7} />
      ) : list && list.total === 0 ? (
        <div className="empty">{search.trim() || status ? 'No orders match these filters.' : 'There are no shop orders yet.'}</div>
      ) : list ? (
        <>
          <div className="lbar">
            <p className="count" role="status">
              {isLoading ? 'Loading…' : `Showing ${from}–${to} of ${plural(list.total, 'order', 'orders')}`}
            </p>
          </div>
          <div className="so-table" style={{ opacity: isLoading ? 0.55 : 1, transition: 'opacity .15s' }}>
            <DataTable cols={cols} rows={rows} rowKey={(o) => o.id} />
          </div>
          <div className="lbar" style={{ marginTop: 14 }}>
            <span />
            <Pager page={list.page} pages={pages} onPage={setPage} />
          </div>
        </>
      ) : null}
    </>
  );
};

/* ================================= detail ================================= */

/** A titled box on the order page. */
const Panel: React.FC<{ title: string; aside?: React.ReactNode; children: React.ReactNode }> = ({ title, aside, children }) => (
  <section className="card so-panel">
    <header>
      <h2>{title}</h2>
      {aside}
    </header>
    <div className="so-panel-b">{children}</div>
  </section>
);

/** Label / value rows. */
const Rows: React.FC<{ rows: [string, React.ReactNode][] }> = ({ rows }) => (
  <dl className="so-kv">
    {rows
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
  </dl>
);

/** Where a paid order's delivery has got to, and the note the member sees; saved together. */
const DeliveryEditor: React.FC<{ ctx: OaContext; order: AdminShopOrder; onSaved: (o: AdminShopOrder) => void }> = ({ ctx, order, onSaved }) => {
  // Only shown for orders that are not cancelled, so the saved step is always one of the three.
  const saved: Delivery = order.deliveryStatus === 'cancelled' ? 'processing' : order.deliveryStatus;
  const [status, setStatus] = useState<Delivery>(saved);
  const [note, setNote] = useState(order.deliveryNote ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = status !== saved || note.trim() !== (order.deliveryNote ?? '');

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await adminService.updateShopDelivery(order.orderId, status, note.trim());
      onSaved(res.data);
      ctx.msg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const stamp = (d: Delivery) =>
    d === 'processing' ? order.paidAt : d === 'shipped' ? order.shippedAt : order.deliveredAt;

  return (
    <>
      <div className="so-steps" role="radiogroup" aria-label="Delivery status">
        {DELIVERY.map((d, i) => {
          const at = stamp(d.value);
          const reached = DELIVERY.findIndex((x) => x.value === saved) >= i;
          return (
            <button
              key={d.value}
              type="button"
              role="radio"
              aria-checked={status === d.value}
              className={`so-step${status === d.value ? ' is-on' : ''}${reached ? ' is-reached' : ''}`}
              onClick={() => setStatus(d.value)}
            >
              <span className="so-step-dot">{reached ? <OaIcon name="check" /> : i + 1}</span>
              <span className="so-step-t">
                <b>{d.label}</b>
                <small>{at && reached ? adminHelper.formatSaved(at) : d.hint}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="ord-field so-note">
        <label htmlFor="so-note">Note for the member (optional)</label>
        <input
          id="so-note"
          type="text"
          className="form-control"
          maxLength={255}
          placeholder="e.g. Blue Dart, tracking number 12345678"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <p className="small text-muted">Shown on the member’s order page, beside the delivery progress.</p>
      </div>
      {error && (
        <div className="alert alert-danger" role="alert" style={{ marginBottom: 12 }}>
          <div>{error}</div>
        </div>
      )}
      <div className="so-acts">
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={!changed || busy}>
          {busy ? 'Saving…' : 'Save delivery'}
        </button>
        {changed && !busy && (
          <button
            type="button"
            className="linkbtn"
            onClick={() => {
              setStatus(saved);
              setNote(order.deliveryNote ?? '');
            }}
          >
            Undo changes
          </button>
        )}
      </div>
    </>
  );
};

const ShopOrderDetail: React.FC<{ ctx: OaContext; orderId: string }> = ({ ctx, orderId }) => {
  const [order, setOrder] = useState<AdminShopOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let live = true;
    adminService.getShopOrder(orderId).then(
      (o) => live && setOrder(o),
      (err) => live && setError(err instanceof Error ? err.message : 'We could not load this order.')
    );
    return () => {
      live = false;
    };
  }, [orderId, nonce]);

  const done = useCallback((o: AdminShopOrder) => setOrder(o), []);
  const [dialog, setDialog] = useState<'cancel' | 'refund' | null>(null);
  const confirmation = useConfirmPayment(adminService.confirmShopOrder, done);
  const actions = useOrderActions(adminService.resendShopOrderEmail, adminService.rejectShopOrder, done);
  const { msg } = ctx;
  useEffect(() => {
    if (confirmation.notice) msg(confirmation.notice);
  }, [confirmation.notice, msg]);
  useEffect(() => {
    if (actions.notice) msg(actions.notice);
  }, [actions.notice, msg]);

  const back = (
    <button type="button" className="linkbtn so-back" onClick={() => ctx.go(ROUTE)}>
      ← All shop orders
    </button>
  );

  if (error) {
    return (
      <>
        {back}
        <div className="alert alert-danger" role="alert">
          <div>
            {error}{' '}
            <button
              type="button"
              className="linkbtn"
              onClick={() => {
                setError(null);
                setNonce((n) => n + 1);
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </>
    );
  }

  if (!order) {
    return (
      <>
        {back}
        <div className="so-skel" aria-busy="true" aria-label="Loading the order">
          <span style={{ height: 44, width: '45%' }} />
          <div className="so-grid">
            <div>
              <span style={{ height: 260 }} />
              <span style={{ height: 220 }} />
            </div>
            <div>
              <span style={{ height: 150 }} />
              <span style={{ height: 150 }} />
              <span style={{ height: 190 }} />
            </div>
          </div>
        </div>
      </>
    );
  }

  const paid = order.status === 'paid';
  const cancelled = order.deliveryStatus === 'cancelled';
  const canCancel = paid && !cancelled && order.deliveryStatus !== 'delivered';
  const gatewayNote = !paid ? adminHelper.gatewayValue(order.gatewayMessage) : null;

  return (
    <>
      {back}
      <div className="so-head">
        <div>
          <p className="so-eyebrow">Shop order · placed {adminHelper.formatSaved(order.createdAt)}</p>
          <h1 className="so-title">{order.orderId}</h1>
          <div className="so-pills">
            <PaymentPill status={order.status} />
            <DeliveryPill order={order} />
          </div>
        </div>
        <div className="so-acts">
          {paid ? (
            <>
              <button type="button" className="btn btn-default btn-sm" onClick={() => actions.open('resend', order)}>
                <OaIcon name="mail" /> {pay.resend}
              </button>
              {!order.refundStatus && (
                <button type="button" className="btn btn-default btn-sm" onClick={() => setDialog('refund')}>
                  <OaIcon name="rupee" /> Refund
                </button>
              )}
              {canCancel && (
                <button type="button" className="btn btn-default btn-sm text-danger" onClick={() => setDialog('cancel')}>
                  Cancel order
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => confirmation.open(order)}>
                {pay.confirm}
              </button>
              {order.status !== 'rejected' && (
                <button type="button" className="btn btn-default btn-sm text-danger" onClick={() => actions.open('reject', order)}>
                  {pay.reject}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="so-grid">
        <div>
          <Panel title="Items" aside={<span className="so-muted">{plural(order.itemCount, 'item', 'items')}</span>}>
            <table className="so-items">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Price</th>
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((i, n) => (
                  <tr key={n}>
                    <td>
                      <b>{i.name}</b>
                      {option(i) && <small>{i.size ? `Size ${i.size}` : option(i)}</small>}
                    </td>
                    <td>{i.quantity}</td>
                    <td>{money(i.unitPrice)}</td>
                    <td>
                      <b>{money(i.lineTotal)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Items</td>
                  <td>{money(order.itemTotal)}</td>
                </tr>
                <tr>
                  <td colSpan={3}>Delivery</td>
                  <td>{order.deliveryCharge ? money(order.deliveryCharge) : 'Included'}</td>
                </tr>
                <tr className="so-total">
                  <td colSpan={3}>{paid ? 'Total paid' : 'Total'}</td>
                  <td>{money(order.amount)}</td>
                </tr>
              </tfoot>
            </table>
          </Panel>

          <Panel title="Delivery">
            {cancelled ? (
              <div className="so-cancelled">
                <b>Cancelled{order.cancelledAt ? ` on ${adminHelper.formatSaved(order.cancelledAt)}` : ''}</b>
                {order.cancelReason && <p>Reason given to the member: “{order.cancelReason}”</p>}
                {!order.refundStatus && <p className="text-danger">Not refunded. Use Refund above if the member is owed their money back.</p>}
              </div>
            ) : paid ? (
              // Keyed by the saved state, so the editor starts again from what was saved.
              <DeliveryEditor key={`${order.deliveryStatus}|${order.deliveryNote ?? ''}`} ctx={ctx} order={order} onSaved={done} />
            ) : (
              <p className="so-muted" style={{ margin: 0 }}>
                Delivery can be updated once the order is paid.
              </p>
            )}
          </Panel>
        </div>

        <div>
          <Panel title="Customer">
            <p className="so-name">{order.fullName}</p>
            <p className="so-line">
              <OaIcon name="mail" />
              <a href={`mailto:${order.email}`}>{order.email}</a>
            </p>
            <p className="so-line">
              <OaIcon name="phone" />
              <a href={`tel:${order.mobile}`}>{order.mobile}</a>
            </p>
          </Panel>

          <Panel
            title="Ship to"
            aside={
              <button type="button" className="linkbtn" onClick={() => navigator.clipboard?.writeText([order.fullName, ...order.addressLines, order.mobile].join('\n')).then(() => ctx.msg('Address copied.'), () => undefined)}>
                <OaIcon name="copy" /> Copy
              </button>
            }
          >
            <address className="so-address">
              <b>{order.fullName}</b>
              {order.addressLines.map((l) => (
                <span key={l}>{l}</span>
              ))}
              <span>{order.mobile}</span>
            </address>
          </Panel>

          <Panel title="Payment">
            <Rows
              rows={[
                ['Status', <PaymentPill key="s" status={order.status} />],
                ['Amount', <b key="a">{money(order.amount)}</b>],
                ['Paid on', order.paidAt ? adminHelper.formatSaved(order.paidAt) : null],
                ['Method', payMode(order.paymentMode)],
                ['CCAvenue ref.', adminHelper.gatewayValue(order.trackingId) ? <span key="r" className="so-mono">{order.trackingId}</span> : null],
                ['Confirmation email', paid ? (order.emailSent ? 'Sent' : <span key="e" className="text-danger">Not sent yet · retried automatically</span>) : null],
                ['Note', gatewayNote],
              ]}
            />
            {order.refundStatus && (
              <div className="so-refund">
                <p className="so-refund-h">{order.refundStatus === 'refunded' ? 'Refunded' : 'Refund in progress'}</p>
                <Rows
                  rows={[
                    ['Amount', order.refundAmount ? <b key="ra">{money(order.refundAmount)}</b> : null],
                    ['How', order.refundMethod === 'ccavenue' ? 'Through CCAvenue' : order.refundMethod === 'manual' ? 'Another way (recorded)' : null],
                    ['Reference', order.refundReference ? <span key="rr" className="so-mono">{order.refundReference}</span> : null],
                    ['On', order.refundedAt ? adminHelper.formatSaved(order.refundedAt) : null],
                    ['By', order.refundedBy],
                  ]}
                />
              </div>
            )}
          </Panel>
        </div>
      </div>

      {dialog && (
        <CancelRefundDialog
          mode={dialog}
          order={order}
          onCancel={() => setDialog(null)}
          onDone={(res) => {
            setDialog(null);
            done(res.data);
            ctx.msg(res.message);
          }}
        />
      )}

      {confirmation.target && (
        <OrderDialog
          title={pay.dialog.title}
          body={pay.dialog.body(confirmation.target.fullName, money(confirmation.target.amount), confirmation.target.orderId)}
          okLabel={pay.dialog.confirm}
          busyLabel={pay.dialog.busy}
          isBusy={confirmation.isBusy}
          error={confirmation.error}
          onCancel={confirmation.cancel}
          onOk={confirmation.submit}
        >
          {(id) => (
            <Field id={id} label={`${pay.dialog.referenceLabel} *`} hint={pay.dialog.referenceHint} error={confirmation.referenceError}>
              <input
                id={id}
                type="text"
                className="form-control"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                maxLength={50}
                autoFocus
                value={confirmation.reference}
                onChange={(e) => confirmation.changeReference(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !confirmation.isBusy) confirmation.submit();
                }}
                aria-invalid={Boolean(confirmation.referenceError) || undefined}
                aria-describedby={`${id}-hint`}
              />
            </Field>
          )}
        </OrderDialog>
      )}

      {actions.target?.action === 'resend' && (
        <OrderDialog
          title={pay.resendDialog.title}
          body={pay.resendDialog.body(actions.target.record.fullName, 'the order confirmation', actions.target.record.email)}
          okLabel={pay.resendDialog.confirm}
          busyLabel={pay.resendDialog.busy}
          isBusy={actions.isBusy}
          error={actions.error}
          onCancel={actions.cancel}
          onOk={actions.submit}
        />
      )}

      {actions.target?.action === 'reject' && (
        <OrderDialog
          title={pay.rejectDialog.title}
          body={pay.rejectDialog.body(actions.target.record.fullName, money(actions.target.record.amount), actions.target.record.orderId)}
          okLabel={pay.rejectDialog.confirm}
          busyLabel={pay.rejectDialog.busy}
          isBusy={actions.isBusy}
          error={actions.error}
          danger
          onCancel={actions.cancel}
          onOk={actions.submit}
        >
          {(id) => (
            <Field id={id} label={pay.rejectDialog.reasonLabel} hint={pay.rejectDialog.reasonHint} error={actions.reasonError}>
              <textarea
                id={id}
                className="form-control"
                rows={2}
                maxLength={200}
                autoFocus
                value={actions.reason}
                onChange={(e) => actions.changeReason(e.target.value)}
                aria-invalid={Boolean(actions.reasonError) || undefined}
                aria-describedby={`${id}-hint`}
              />
            </Field>
          )}
        </OrderDialog>
      )}
    </>
  );
};

/* ============================ cancel / refund ============================ */

/**
 * Cancelling an order (with a reason, and how the payment is refunded) or refunding one. The server
 * checks everything again; this keeps the choices to the ones that can work for this order, and asks
 * the admin to tick that they mean it before any money moves.
 */
const CancelRefundDialog: React.FC<{
  mode: 'cancel' | 'refund';
  order: AdminShopOrder;
  onCancel: () => void;
  onDone: (res: { data: AdminShopOrder; message: string }) => void;
}> = ({ mode, order, onCancel, onDone }) => {
  const refunded = Boolean(order.refundStatus);
  const [reason, setReason] = useState('');
  const [method, setMethod] = useState<ShopRefundMethod | 'none'>(refunded ? 'none' : mode === 'refund' ? (order.canRefundOnline ? 'ccavenue' : 'manual') : order.canRefundOnline ? 'ccavenue' : 'none');
  const [reference, setReference] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const amount = money(order.amount);
  const movesMoney = method !== 'none';

  const submit = async () => {
    // The same rules as the server, so the admin sees what is missing before anything is sent.
    const errs: Record<string, string> = {};
    if (mode === 'cancel' && reason.trim().length < 3) errs.reason = 'Write a short reason: the member is told why.';
    if (method === 'manual' && !/^[A-Za-z0-9][A-Za-z0-9\-/ ]{3,59}$/.test(reference.trim())) errs.reference = 'Enter the bank, UPI or CCAvenue reference of the money sent back (4 to 60 characters).';
    if (movesMoney && !agreed) errs.agreed = `Tick to confirm that ${amount} should be refunded.`;
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    setError(null);
    try {
      const res =
        mode === 'cancel'
          ? await adminService.cancelShopOrder(order.orderId, { reason: reason.trim(), refund: method, reference: reference.trim() })
          : await adminService.refundShopOrder(order.orderId, { method: method as ShopRefundMethod, reference: reference.trim() });
      onDone(res);
    } catch (err) {
      const fields = (err as { fields?: Partial<Record<string, string>> }).fields;
      if (fields && Object.keys(fields).length) setFieldErrors(fields);
      setError(err instanceof Error ? err.message : 'That did not work. Please try again.');
      setBusy(false);
    }
  };

  const options: { value: ShopRefundMethod | 'none'; label: string; hint: string; disabled?: boolean }[] = [
    {
      value: 'ccavenue',
      label: `Refund ${amount} through CCAvenue`,
      hint: order.canRefundOnline ? 'Sent back to the card, UPI or bank account the member paid with.' : 'Not available: this payment has no CCAvenue reference.',
      disabled: !order.canRefundOnline,
    },
    { value: 'manual', label: 'Record a refund made another way', hint: 'You have already sent the money back (bank transfer, UPI). Give its reference.' },
    ...(mode === 'cancel' ? [{ value: 'none' as const, label: 'Do not refund', hint: 'Cancel only. You can still refund later.' }] : []),
  ];

  return (
    <OrderDialog
      title={mode === 'cancel' ? `Cancel order ${order.orderId}?` : `Refund order ${order.orderId}?`}
      body={
        mode === 'cancel'
          ? `${order.fullName} paid ${amount}. The order will be marked cancelled, its delivery stops, and they are emailed the reason${refunded ? '' : ' and what happens to their money'}.`
          : `${order.fullName} paid ${amount}. The full amount is refunded once, and they are emailed. This cannot be undone.`
      }
      okLabel={mode === 'cancel' ? (movesMoney ? 'Cancel and refund' : 'Cancel order') : `Refund ${amount}`}
      busyLabel={movesMoney ? 'Refunding…' : 'Cancelling…'}
      isBusy={busy}
      error={error}
      danger
      onCancel={onCancel}
      onOk={submit}
    >
      {(id) => (
        <>
          {mode === 'cancel' && (
            <Field id={`${id}-r`} label="Reason (sent to the member) *" hint="e.g. Out of stock in your size." error={fieldErrors.reason ?? null}>
              <textarea
                id={`${id}-r`}
                className="form-control"
                rows={2}
                maxLength={255}
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-invalid={Boolean(fieldErrors.reason) || undefined}
                aria-describedby={`${id}-r-hint`}
              />
            </Field>
          )}

          {refunded ? (
            <p className="small text-muted" style={{ margin: '4px 0 0' }}>
              This order has already been refunded, so cancelling it moves no money.
            </p>
          ) : (
            <fieldset className="so-choice">
              <legend>{mode === 'cancel' ? 'The payment' : 'How is it refunded?'}</legend>
              {options.map((o) => (
                <label key={o.value} className={`so-opt${method === o.value ? ' is-on' : ''}${o.disabled ? ' is-off' : ''}`}>
                  <input type="radio" name={`${id}-m`} value={o.value} checked={method === o.value} disabled={o.disabled} onChange={() => setMethod(o.value)} />
                  <span>
                    <b>{o.label}</b>
                    <small>{o.hint}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          {method === 'manual' && (
            <Field id={`${id}-ref`} label="Refund reference *" hint="The bank, UPI or CCAvenue reference of the money sent back." error={fieldErrors.reference ?? null}>
              <input
                id={`${id}-ref`}
                type="text"
                className="form-control"
                maxLength={60}
                autoComplete="off"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                aria-invalid={Boolean(fieldErrors.reference) || undefined}
                aria-describedby={`${id}-ref-hint`}
              />
            </Field>
          )}

          {movesMoney && (
            <label className={`so-agree${fieldErrors.agreed ? ' is-bad' : ''}`}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>
                I confirm {amount} should be refunded to {order.fullName}
                {method === 'manual' ? ' (already sent)' : ''}. This cannot be undone.
              </span>
            </label>
          )}
          {fieldErrors.agreed && <p className="small text-danger" style={{ margin: '6px 0 0' }}>{fieldErrors.agreed}</p>}
        </>
      )}
    </OrderDialog>
  );
};

/** #shop-orders is the list; #shop-orders/<order number> is one order. */
export const ShopOrdersPage: React.FC<{ ctx: OaContext }> = ({ ctx }) =>
  ctx.id ? <ShopOrderDetail ctx={ctx} orderId={decodeURIComponent(ctx.id)} /> : <ShopOrdersList ctx={ctx} />;
