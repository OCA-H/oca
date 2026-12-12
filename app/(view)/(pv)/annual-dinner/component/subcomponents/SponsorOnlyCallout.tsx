import React from 'react';
import Link from 'next/link';
import { donationFundHref } from '@/app/(view)/common/helper/routes';

/** Code of the "Sponsor a teacher" contribution fund (seeded in 0004_contributions.sql). */
const SPONSOR_FUND = 'sponsor';

/**
 * For members who are not coming to the dinner but still want to sponsor a teacher: links to the
 * contribution form with "Sponsor a teacher" already chosen, so no pass is needed.
 */
export const SponsorOnlyCallout: React.FC = () => (
  <aside className="dn-sponsor-only" aria-labelledby="dn-sponsor-only-title">
    <span className="dn-sponsor-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path
          d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
    </span>
    <div className="dn-sponsor-only-t">
      <b id="dn-sponsor-only-title">Can&rsquo;t make it to the dinner?</b>
      <p>
        You can still honour the teachers who shaped us. Sponsor a teacher on its own, with no dinner pass
        needed.
      </p>
    </div>
    <Link className="btn btn-gold dn-sponsor-only-btn" href={donationFundHref(SPONSOR_FUND)}>
      Sponsor a teacher
      <svg viewBox="0 0 24 24" fill="none" width="16" height="16" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  </aside>
);

export default SponsorOnlyCallout;
