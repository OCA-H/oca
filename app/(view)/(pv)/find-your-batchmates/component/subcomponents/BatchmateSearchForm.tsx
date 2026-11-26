'use client';

import React from 'react';
import Link from 'next/link';
import { findBatchmatesContent as text } from '../../content';
import { useFindBatchmatesHandler } from '../../handler';
import { BatchmateResults } from './BatchmateResults';

const LockIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="10.5" width="16" height="10.5" rx="2.5" />
    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    <circle cx="12" cy="15.5" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);

/**
 * The directory search: name and batch, with city and profession folded away. Signed-out visitors
 * see it behind a frosted lock that asks them to sign in.
 */
export const BatchmateSearchForm: React.FC = () => {
  const { query, setField, handleSubmit, clear, result, searched, isSearching, error, user, isAuthenticated, isLoading } =
    useFindBatchmatesHandler();
  const { form, lock } = text;
  const isLocked = !isLoading && !isAuthenticated;
  const isFilled = Object.values(query).some((value) => value.trim());

  return (
    <div className={`fy-lockable${isLocked ? ' is-locked' : ''}`}>
      <form onSubmit={handleSubmit} noValidate inert={isLocked} aria-hidden={isLocked || undefined} aria-busy={isSearching}>
        <div className="field-row">
          <div className="field">
            <label htmlFor="fb-name">{form.name.label}</label>
            <input id="fb-name" type="text" autoComplete="off" placeholder={form.name.placeholder} value={query.name} onChange={(e) => setField('name', e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="fb-batch">{form.batch.label}</label>
            <input id="fb-batch" type="text" inputMode="numeric" autoComplete="off" placeholder={form.batch.placeholder} value={query.batch} onChange={(e) => setField('batch', e.target.value)} />
          </div>
        </div>
        <details className="fy-more">
          <summary>{form.more}</summary>
          <div className="field-row">
            <div className="field">
              <label htmlFor="fb-city">{form.city.label}</label>
              <input id="fb-city" type="text" placeholder={form.city.placeholder} value={query.city} onChange={(e) => setField('city', e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="fb-prof">{form.profession.label}</label>
              <input id="fb-prof" type="text" placeholder={form.profession.placeholder} value={query.profession} onChange={(e) => setField('profession', e.target.value)} />
            </div>
          </div>
        </details>
        <button className="btn btn-primary" type="submit" style={{ width: '100%', marginTop: 22 }} disabled={isLoading || isSearching}>
          {isSearching ? form.searching : form.submit}
        </button>
        <div className="fy-note-row">
          <p className="form-note">{isLoading ? form.noteChecking : user ? form.noteSignedIn(user.fullName) : ''}</p>
          {(isFilled || result) && (
            <button type="button" className="fy-clear" onClick={clear}>
              {form.clear}
            </button>
          )}
        </div>
        {error && (
          <p className="mp-hint mp-hint--bad" role="alert">
            {error}
          </p>
        )}
        {result && <BatchmateResults result={result} query={searched} />}
      </form>

      {isLocked && (
        <div className="fy-lock" role="region" aria-labelledby="fy-lock-title">
          <div className="fy-lock-card">
            <span className="fy-lock-icon">
              <LockIcon />
            </span>
            <span className="fy-lock-eyebrow">{lock.eyebrow}</span>
            <h3 id="fy-lock-title">{lock.title}</h3>
            <p>{lock.text}</p>
            <Link className="btn btn-primary" href={text.signInToSearch.href}>
              {lock.signIn}
            </Link>
            <Link className="fy-lock-join" href={text.becomeMember.href}>
              {lock.join}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default BatchmateSearchForm;
