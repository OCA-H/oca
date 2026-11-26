'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/(view)/common/helper/useAuth';
import { findBatchmatesContent as text } from '../../content';

/** The hero's buttons: sign in or join for visitors, straight to the search for members. */
export const HeroSearchActions: React.FC = () => {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? (
    <>
      <a className="btn btn-primary" href={text.searchNow.href}>
        {text.searchNow.label}
      </a>
      <Link className="btn btn-secondary" href={text.updateEntry.href}>
        {text.updateEntry.label}
      </Link>
    </>
  ) : (
    <>
      <Link className="btn btn-primary" href={text.signInToSearch.href}>
        {text.signInToSearch.label}
      </Link>
      <Link className="btn btn-secondary" href={text.becomeMember.href}>
        {text.becomeMember.label}
      </Link>
    </>
  );
};

/** The links under "Look up a Columban". */
export const AsideSearchLinks: React.FC = () => {
  const { user } = useAuth();
  return (
    <div className="aside-links">
      {user ? (
        <>
          <p className="fy-signed-in">{text.signedInAs(user.fullName)}</p>
          <Link href={text.updateEntry.href}>{text.updateEntry.label}</Link>
        </>
      ) : (
        <>
          <Link href={text.signInToSearch.href}>{text.signInToSearch.label}</Link>
          <Link href={text.becomeMember.href}>{text.becomeMember.label}</Link>
        </>
      )}
    </div>
  );
};
