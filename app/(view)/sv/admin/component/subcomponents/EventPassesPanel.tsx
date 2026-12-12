'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { CustomDropdown } from '@/app/(view)/common/component/CustomDropdown';
import { adminContent, type AdminPanel, type PassEvent } from '../../content';
import { useRecordList, usePassEditor } from '../../handler';
import { adminHelper } from '../../helper';
import { adminService, type AdminEventPass, type FieldSpec } from '../../services';
import { AdminConfirmDialog } from './AdminConfirmDialog';
import { AdminIcon } from './AdminIcon';
import { FieldInput } from './FieldInput';
import { RecordPanelFrame } from './RecordPanelFrame';

const text = adminContent.passes;

// The pass form, in the editor's field style. Limits match EventPassService.updateFromAdmin.
type FormField = FieldSpec & { wide?: boolean };
const FIELD_GROUPS: { title: string; lead: string; fields: FormField[] }[] = [
  {
    ...text.groups.booking,
    fields: [
      { key: 'status', label: text.fields.status, type: 'select', options: text.statusOptions },
      { key: 'price', label: text.fields.price, type: 'number', min: 0, hint: text.hints.price },
      { key: 'totalQuantity', label: text.fields.totalQuantity, type: 'number', min: 0, hint: text.hints.totalQuantity },
    ],
  },
  {
    ...text.groups.card,
    fields: [
      { key: 'title', label: text.fields.title, type: 'text', required: true, max: 150, hint: text.hints.title },
      { key: 'label', label: text.fields.label, type: 'text', required: true, max: 200, hint: text.hints.label },
      { key: 'batchEligibility', label: text.fields.batchEligibility, type: 'text', max: 100 },
      { key: 'displayOrder', label: text.fields.displayOrder, type: 'number', min: 0 },
      { key: 'statusNote', label: text.fields.statusNote, type: 'text', max: 255, hint: text.hints.statusNote, wide: true },
      { key: 'description', label: text.fields.description, type: 'textarea', max: 500 },
    ],
  },
  {
    ...text.groups.addons,
    fields: [
      { key: 'includesSpouse', label: text.fields.includesSpouse, type: 'select', options: text.yesNoOptions, hint: text.hints.includesSpouse },
      { key: 'allowsChildren', label: text.fields.allowsChildren, type: 'select', options: text.yesNoOptions, hint: text.hints.allowsChildren },
      { key: 'allowsTeacherSponsorship', label: text.fields.allowsTeacherSponsorship, type: 'select', options: text.yesNoOptions, hint: text.hints.allowsTeacherSponsorship },
    ],
  },
];
const ALL_FIELDS = FIELD_GROUPS.flatMap((group) => group.fields);

type PassState = 'open' | 'locked' | 'soldout';
type PassFilter = (typeof text.filters)[number]['value'];
/** Locked wins over sold out: a locked pass cannot be booked either way. */
const passState = (pass: AdminEventPass): PassState => (pass.status === 'locked' ? 'locked' : pass.availableQuantity === 0 ? 'soldout' : 'open');
const rupees = (value: string) => adminHelper.formatRupees(Number(value));

// The pass form has no images.
const noUpload = (): string => {
  throw new Error('No uploads here.');
};

interface PassItemProps {
  pass: AdminEventPass;
  page: string;
  onSaved: (pass: AdminEventPass) => void;
  onCloned: (copy: AdminEventPass) => void;
  /** A pass just cloned starts open, ready to edit. */
  startOpen?: boolean;
}

const PassItem: React.FC<PassItemProps> = ({ pass, page, onSaved, onCloned, startOpen = false }) => {
  const [isOpen, setIsOpen] = useState(startOpen);
  const editor = usePassEditor(pass, onSaved, onCloned);
  const isLocked = pass.status === 'locked';
  const bodyId = `ad-pass-${pass.id}`;
  const hasError = Object.keys(editor.fieldErrors).length > 0;
  const isSoldOut = pass.availableQuantity === 0;
  const badge =
    pass.status === 'locked'
      ? { tone: 'warn', label: text.locked }
      : isSoldOut
        ? { tone: 'bad', label: text.soldOut }
        : { tone: 'ok', label: text.open };
  const taken =
    pass.totalQuantity && pass.availableQuantity !== null ? Math.min(100, Math.max(0, ((pass.totalQuantity - pass.availableQuantity) / pass.totalQuantity) * 100)) : 0;

  return (
    <li className={`ad-item ad-rec${isOpen ? ' is-open' : ''}${hasError ? ' has-error' : ''}`}>
      <div className="ad-item-head">
        <button className="ad-item-toggle" type="button" aria-expanded={isOpen} aria-controls={bodyId} onClick={() => setIsOpen((open) => !open)}>
          <span className="ad-item-thumb">
            <AdminIcon name="ticket" />
          </span>
          <span className="ad-item-t">
            <small>
              {pass.tierTitle} · {adminHelper.formatRupees(pass.price)}
            </small>
            <b>{pass.label}</b>
          </span>
          <span className="ad-pass-facts">
            <span className="ad-pass-seats">
              <span>{text.seats(pass.availableQuantity, pass.totalQuantity)}</span>
              <span className="ad-meter" aria-hidden="true">
                <span style={{ width: `${taken}%` }} />
              </span>
              <span className="ad-pass-paid">{text.sold(pass.paid)}</span>
            </span>
            <span className={`ad-badge ad-badge--${badge.tone}`}>{badge.label}</span>
          </span>
          <AdminIcon name="chevron" className="ad-item-chev" />
        </button>
        <div className="ad-item-tools">
          <button
            type="button"
            role="switch"
            aria-checked={!isLocked}
            className={`ad-tool ad-tool-lock${isLocked ? ' is-locked' : ''}`}
            onClick={() => editor.askStatus(isLocked)}
            disabled={editor.isSaving}
            aria-label={`${text.switchLabel}: ${pass.label}`}
            title={isLocked ? text.lockHint.locked : text.lockHint.open}
          >
            <AdminIcon name={isLocked ? 'lock' : 'unlock'} />
          </button>
          <button
            type="button"
            className="ad-tool"
            onClick={editor.askClone}
            disabled={editor.isSaving}
            aria-label={`${text.clone}: ${pass.label}`}
            title={text.clone}
          >
            <AdminIcon name="copy" />
          </button>
        </div>
      </div>
      {!isOpen && editor.error && !editor.pendingStatus && !editor.isConfirming && !editor.isCloning && (
        <p className="ms-error ad-rec-error" role="alert">
          {editor.error}
        </p>
      )}

      {isOpen && (
        <div className="ad-item-body" id={bodyId}>
          <form className="cf-form mp-form ad-recform" noValidate onSubmit={editor.handleSubmit} aria-busy={editor.isSaving}>
            {FIELD_GROUPS.map((group) => (
              <fieldset className="ad-section" key={group.title}>
                <legend className="ad-section-head">
                  <b>{group.title}</b>
                  <span>{group.lead}</span>
                </legend>
                <div className="ad-grid">
                  {group.fields.map((field) => (
                    <React.Fragment key={field.key}>
                      <FieldInput
                        field={field}
                        wide={field.wide}
                        name={`pass-${pass.id}-${field.key}`}
                        value={editor.form[field.key as keyof typeof editor.form]}
                        onChange={(value) => editor.setField(field.key as keyof typeof editor.form, String(value))}
                        onChoose={noUpload}
                        error={editor.fieldErrors[field.key]}
                      />
                      {field.key === 'totalQuantity' && (
                        <div
                          style={{
                            gridColumn: '1 / -1',
                            marginTop: '-4px',
                            marginBottom: '10px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '12px', fontWeight: 600, color: '#33503d' }}>
                              Increase limit:
                            </span>
                            {[10, 25, 50, 100].map((delta) => (
                              <button
                                key={delta}
                                type="button"
                                className="btn btn-secondary btn-sm"
                                style={{
                                  padding: '3px 10px',
                                  fontSize: '12px',
                                  minHeight: 'unset',
                                  height: '26px',
                                  borderRadius: '4px',
                                  cursor: 'pointer',
                                }}
                                onClick={() => editor.increaseLimit(delta)}
                              >
                                +{delta}
                              </button>
                            ))}
                          </div>
                          <div
                            style={{
                              padding: '8px 12px',
                              background: '#f4f8f5',
                              borderRadius: '6px',
                              border: '1px solid #dbe6dd',
                              fontSize: '12.5px',
                              color: '#16572e',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: '6px',
                            }}
                          >
                            <span>
                              <strong>Seats left:</strong>{' '}
                              {pass.availableQuantity !== null
                                ? `${pass.availableQuantity} left (${pass.paid} booked)`
                                : 'Unlimited'}
                            </span>
                            <span style={{ fontSize: '11.5px', color: '#666' }}>
                              Maintained automatically by database
                            </span>
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="ad-message">
              <div className="mp-ok" role="status" hidden={!editor.isSaved}>
                <AdminIcon name="check" />
                <p>{text.saved(page)}</p>
              </div>
              {editor.error && !editor.isConfirming && (
                <p className="ms-error" role="alert">
                  {editor.error}
                </p>
              )}
            </div>
            <div className="ad-form-foot">
              {editor.isDirty && <span className="ad-dirty">{adminContent.editor.unsaved}</span>}
              <button className="cf-reset" type="button" onClick={editor.reset} disabled={editor.isSaving || !editor.isDirty}>
                {text.reset}
              </button>
              <button className="btn btn-primary mp-save" type="submit" disabled={editor.isSaving || !editor.isDirty}>
                {text.save}
              </button>
            </div>
          </form>
        </div>
      )}

      {editor.isConfirming && (
        <AdminConfirmDialog
          title={text.confirm.title(pass.label)}
          body={text.confirm.body(page)}
          changes={adminHelper.formChanges(ALL_FIELDS, editor.saved, editor.form, { price: rupees })}
          confirmLabel={text.confirm.yes}
          busyLabel={text.confirm.busy}
          isBusy={editor.isSaving}
          error={editor.error}
          onCancel={editor.cancelConfirm}
          onConfirm={editor.confirmSave}
        />
      )}

      {editor.isCloning && (
        <AdminConfirmDialog
          title={text.confirmClone.title(pass.label)}
          body={text.confirmClone.body}
          confirmLabel={text.confirmClone.yes}
          busyLabel={text.confirmClone.busy}
          isBusy={editor.isSaving}
          error={editor.error}
          onCancel={editor.cancelClone}
          onConfirm={editor.confirmClone}
        />
      )}

      {editor.pendingStatus &&
        (() => {
          const copy = editor.pendingStatus === 'locked' ? text.confirmLock : text.confirmUnlock;
          return (
            <AdminConfirmDialog
              title={copy.title(pass.label)}
              body={copy.body}
              confirmLabel={copy.yes}
              busyLabel={text.confirm.busy}
              isBusy={editor.isSaving}
              error={editor.error}
              onCancel={editor.cancelStatus}
              onConfirm={editor.confirmStatus}
            />
          );
        })()}
    </li>
  );
};

interface EventPassesPanelProps {
  passEvent: PassEvent;
  isActive: boolean;
  onBack: (panel: AdminPanel) => void;
}

/** Every pass of one event: open its card to change the price, seats, or whether it can be booked. */
export const EventPassesPanel: React.FC<EventPassesPanelProps> = ({ passEvent, isActive, onBack }) => {
  const load = useCallback(() => adminService.listPasses(passEvent.event), [passEvent.event]);
  const { items: passes, setItems, error, isLoading, reload } = useRecordList(load, isActive);

  const replace = (saved: AdminEventPass) => setItems((list) => list && list.map((pass) => (pass.id === saved.id ? saved : pass)));

  // Search and filters work on the loaded list: an event has a few dozen passes at most.
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PassFilter>('all');
  const [tier, setTier] = useState('');
  const tiers = useMemo(() => Array.from(new Set((passes ?? []).map((pass) => pass.tierTitle))).sort(), [passes]);
  const counts = useMemo(() => {
    const tally: Record<PassFilter, number> = { all: 0, open: 0, locked: 0, soldout: 0 };
    for (const pass of passes ?? []) {
      if (tier && pass.tierTitle !== tier) continue;
      tally.all += 1;
      tally[passState(pass)] += 1;
    }
    return tally;
  }, [passes, tier]);
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (passes ?? []).filter((pass) => {
      if (tier && pass.tierTitle !== tier) return false;
      if (filter !== 'all' && passState(pass) !== filter) return false;
      if (words.length === 0) return true;
      const haystack = [pass.label, pass.tierTitle, pass.passId, pass.title, pass.batchEligibility, pass.description, String(pass.price)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }, [passes, search, filter, tier]);
  const isFiltered = search.trim() !== '' || filter !== 'all' || tier !== '';
  const clearFilters = () => {
    setSearch('');
    setFilter('all');
    setTier('');
  };

  // A clone goes straight after the pass it came from, and opens for editing; filters clear so it is in view.
  const [clonedId, setClonedId] = useState<number | null>(null);
  const addClone = (sourceId: number) => (copy: AdminEventPass) => {
    clearFilters();
    setItems((list) => {
      if (!list) return list;
      const at = list.findIndex((pass) => pass.id === sourceId);
      return at < 0 ? [...list, copy] : [...list.slice(0, at + 1), copy, ...list.slice(at + 1)];
    });
    setClonedId(copy.id);
  };

  return (
    <RecordPanelFrame
      panel={passEvent.passes}
      isActive={isActive}
      onBack={onBack}
      isLoading={isLoading}
      hasLoaded={passes !== null}
      error={error}
      onReload={reload}
      action={
        <a className="mp-photo-btn ad-view" href={passEvent.href} target="_blank" rel="noopener noreferrer">
          {text.viewOnSite}
          <AdminIcon name="ext" />
        </a>
      }
    >
      {passes && (
        <div className="mp-fade">
          {passes.length > 0 && (
            <>
              <input className="ad-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={text.search} aria-label={text.search} />
              <div className="ad-toolbar">
                <div className="ad-pills" role="group" aria-label="Booking status">
                  {text.filters.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`ad-pill${filter === option.value ? ' is-active' : ''}`}
                      aria-pressed={filter === option.value}
                      onClick={() => setFilter(option.value)}
                    >
                      {option.icon && <AdminIcon name={option.icon} />}
                      {option.label}
                      <span className="ad-pill-n">{counts[option.value]}</span>
                    </button>
                  ))}
                </div>
                {tiers.length > 1 && (
                  <div className="ad-pass-tierpick">
                    <CustomDropdown
                      id={`ad-pass-tier-${passEvent.event}`}
                      name="tier"
                      value={tier}
                      onChange={(value) => setTier(String(value))}
                      options={[{ value: '', label: text.tierAll }, ...tiers.map((title) => ({ value: title, label: title }))]}
                      ariaLabel={text.tierLabel}
                    />
                  </div>
                )}
              </div>
            </>
          )}
          {passes.length === 0 ? (
            <p className="mp-hint">{adminContent.records.empty}</p>
          ) : shown.length === 0 && isFiltered ? (
            <div className="ad-empty">
              <p>{text.noMatch}</p>
              <button type="button" className="ad-pass-clear" onClick={clearFilters}>
                {text.clearFilters}
              </button>
            </div>
          ) : (
            <ul className="ad-items">
              {shown.map((pass) => (
                <PassItem key={pass.id} pass={pass} page={passEvent.page} onSaved={replace} onCloned={addClone(pass.id)} startOpen={pass.id === clonedId} />
              ))}
            </ul>
          )}
        </div>
      )}
    </RecordPanelFrame>
  );
};

export default EventPassesPanel;
