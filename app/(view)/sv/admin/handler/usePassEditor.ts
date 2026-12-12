'use client';

import { useState } from 'react';
import { ApiError, type ApiFieldErrors } from '@/app/(view)/common/services/api.service';
import { adminService, type AdminEventPass, type EventPassChanges } from '../services';

/** Form values: numbers stay strings while typed, so a cleared box is not read as 0. */
export type PassForm = Record<keyof EventPassChanges, string>;

// Add-on switches show as a Yes/No select, so they are held as 'yes' or 'no' while editing.
const yesNo = (value: boolean) => (value ? 'yes' : 'no');

export const passToForm = (pass: AdminEventPass): PassForm => ({
  title: pass.title,
  label: pass.label,
  includesSpouse: yesNo(pass.includesSpouse),
  allowsChildren: yesNo(pass.allowsChildren),
  allowsTeacherSponsorship: yesNo(pass.allowsTeacherSponsorship),
  description: pass.description ?? '',
  batchEligibility: pass.batchEligibility ?? '',
  price: String(pass.price),
  totalQuantity: pass.totalQuantity === null ? '' : String(pass.totalQuantity),
  availableQuantity: pass.availableQuantity === null ? '' : String(pass.availableQuantity),
  status: pass.status,
  statusNote: pass.statusNote ?? '',
  displayOrder: String(pass.displayOrder),
});

// An empty number box goes as NaN, which the API rejects beside that field.
const toNumber = (value: string) => (value.trim() === '' ? Number.NaN : Number(value));
// Empty seat boxes go as null: the pass is not limited.
const toSeats = (value: string) => (value.trim() === '' ? null : Number(value));

/**
 * The edit form for one pass. Saving asks first: the form opens a confirm dialog listing the
 * changes, and only its confirm button writes to the database. `onSaved` gets the pass as saved.
 */
export function usePassEditor(pass: AdminEventPass, onSaved: (pass: AdminEventPass) => void, onCloned?: (copy: AdminEventPass) => void) {
  const [form, setForm] = useState<PassForm>(() => passToForm(pass));
  const [shownVersion, setShownVersion] = useState(pass.updatedAt);
  const [fieldErrors, setFieldErrors] = useState<ApiFieldErrors>({});
  if (pass.updatedAt !== shownVersion) {
    // The pass changed (saved here, or fetched again): the form starts again from it.
    setShownVersion(pass.updatedAt);
    setForm(passToForm(pass));
    setFieldErrors({});
  }
  const [error, setError] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const saved = passToForm(pass);
  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);

  const setField = (key: keyof PassForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((errors) => {
      const rest = { ...errors };
      delete rest[key];
      return rest;
    });
    setIsSaved(false);
  };

  const increaseLimit = (delta: number) => {
    const current = form.totalQuantity.trim() === '' ? 0 : Number(form.totalQuantity);
    if (!isNaN(current)) {
      setField('totalQuantity', String(Math.max(0, current + delta)));
    }
  };

  const reset = () => {
    setForm(saved);
    setFieldErrors({});
    setError(null);
  };

  /** The form's submit: asks before saving. */
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || !isDirty) return;
    setError(null);
    setIsConfirming(true);
  };

  const cancelConfirm = () => {
    setIsConfirming(false);
    setError(null);
  };

  const send = (values: PassForm) =>
    adminService.updatePass(pass.id, {
      ...values,
      includesSpouse: values.includesSpouse === 'yes',
      allowsChildren: values.allowsChildren === 'yes',
      allowsTeacherSponsorship: values.allowsTeacherSponsorship === 'yes',
      price: toNumber(values.price),
      totalQuantity: toSeats(values.totalQuantity),
      availableQuantity: toSeats(values.availableQuantity),
      displayOrder: toNumber(values.displayOrder),
    });

  const confirmSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const result = await send(form);
      setIsConfirming(false);
      setIsSaved(true);
      onSaved(result);
    } catch (err) {
      const fields = err instanceof ApiError ? err.fields : {};
      if (Object.keys(fields).length > 0) {
        // Problems with fields are shown beside them, so the dialog steps aside.
        setFieldErrors(fields);
        setIsConfirming(false);
      }
      setError(err instanceof Error ? err.message : 'Could not save this pass.');
    } finally {
      setIsSaving(false);
    }
  };

  // The row's lock switch: asks, then saves only the new status, leaving any unsaved form edits alone.
  const [pendingStatus, setPendingStatus] = useState<'active' | 'locked' | null>(null);
  const askStatus = (open: boolean) => {
    setError(null);
    setPendingStatus(open ? 'active' : 'locked');
  };
  const cancelStatus = () => {
    setPendingStatus(null);
    setError(null);
  };
  const confirmStatus = async () => {
    if (!pendingStatus) return;
    setIsSaving(true);
    setError(null);
    try {
      const result = await send({ ...saved, status: pendingStatus });
      setPendingStatus(null);
      onSaved(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change this pass.');
    } finally {
      setIsSaving(false);
    }
  };

  // Clone: asks, then adds a locked copy of the pass as saved (unsaved form edits are not copied).
  const [isCloning, setIsCloning] = useState(false);
  const askClone = () => {
    setError(null);
    setIsCloning(true);
  };
  const cancelClone = () => {
    setIsCloning(false);
    setError(null);
  };
  const confirmClone = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const copy = await adminService.clonePass(pass.id);
      setIsCloning(false);
      onCloned?.(copy);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not clone this pass.');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    form,
    saved,
    setField,
    increaseLimit,
    fieldErrors,
    error,
    isSaving,
    isSaved,
    isDirty,
    reset,
    handleSubmit,
    isConfirming,
    cancelConfirm,
    confirmSave,
    pendingStatus,
    askStatus,
    cancelStatus,
    confirmStatus,
    isCloning,
    askClone,
    cancelClone,
    confirmClone,
  };
}

export default usePassEditor;
