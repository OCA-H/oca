'use client';

import React from 'react';
import { SECTION_SPECS, SITE_SECTION_KEYS, type SiteSectionKey } from '@/app/api/(features)/(pview)/site/schema/sectionSpecs';
import { SectionEditorPanel } from '@/app/(view)/sv/admin/component/subcomponents/SectionEditorPanel';
import { SECTION_API } from '@/app/(view)/sv/admin/services';
import { PageHead } from './OaUi';
import type { OaContext } from './oaContext';

const noop = () => undefined;

/**
 * A website section edited from the console with the Super Admin panel's own editor, through the
 * console's API (/api/sv/oca-admin/content), which lets admins edit only these sections.
 */
const SectionPage: React.FC<{ ctx: OaContext; sectionKey: SiteSectionKey }> = ({ ctx, sectionKey }) => {
  const spec = SECTION_SPECS.find((s) => s.key === sectionKey);
  if (!spec) return null;
  return (
    <div className="oa-section">
      <PageHead title={spec.label} />
      <SectionEditorPanel spec={spec} isActive onSaved={noop} apiBase={SECTION_API.ocaAdmin} onDirtyChange={ctx.setDirty} />
    </div>
  );
};

/** The home page's News & Notices: its cards, and each notice's own page under /news. Not in the console's menu for now. */
export const NewsNoticesPage: React.FC<{ ctx: OaContext }> = ({ ctx }) => <SectionPage ctx={ctx} sectionKey={SITE_SECTION_KEYS.homeNotices} />;

/** The home page's OCA Hangout posts: photos and videos. */
export const HangoutPage: React.FC<{ ctx: OaContext }> = ({ ctx }) => <SectionPage ctx={ctx} sectionKey={SITE_SECTION_KEYS.homeHangout} />;

/** The home page's Our Gallery photos. */
export const GalleryPage: React.FC<{ ctx: OaContext }> = ({ ctx }) => <SectionPage ctx={ctx} sectionKey={SITE_SECTION_KEYS.homeGallery} />;
