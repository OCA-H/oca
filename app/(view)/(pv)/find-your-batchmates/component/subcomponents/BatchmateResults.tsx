'use client';

import React from 'react';
import { useContact } from '@/app/(view)/common/component/ContactProvider';
import { findBatchmatesContent as text } from '../../content';
import { findBatchmatesHelper, type BatchmateQuery } from '../../helper';
import type { DirectoryResult } from '../../services';

/** The Columbans a search found, or a way to ask the Secretariat when it found none. */
export const BatchmateResults: React.FC<{ result: DirectoryResult; query: BatchmateQuery }> = ({ result, query }) => {
  const contact = useContact();
  const { result: copy } = text;

  if (result.total === 0) {
    const mailto = `${contact.mailto(copy.subject)}&body=${encodeURIComponent(
      `Please help me find these Columbans:\n\n${findBatchmatesHelper.queryLines(query)}\n`
    )}`;
    return (
      <div className="fy-result fy-empty" role="status">
        <strong>{copy.emptyTitle}</strong>
        <p>{copy.emptyText}</p>
        <a href={mailto}>{copy.askSecretariat}</a>
      </div>
    );
  }

  return (
    <div className="fy-results">
      <p className="fy-count" role="status">
        {copy.count(result.results.length, result.total)}
      </p>
      <ul className="fy-list">
        {result.results.map((entry) => (
          <li className="fy-person" key={entry.id}>
            <span className="fy-avatar" aria-hidden="true">
              {findBatchmatesHelper.initials(entry.name)}
            </span>
            <div className="fy-person-body">
              <span className="fy-person-name">{entry.name}</span>
              <span className="fy-person-meta">
                <span>{entry.batchYear ? copy.batch(entry.batchYear) : copy.noBatch}</span>
                {entry.house && <span>{copy.house(entry.house)}</span>}
                {entry.city && <span>{entry.city}</span>}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default BatchmateResults;
