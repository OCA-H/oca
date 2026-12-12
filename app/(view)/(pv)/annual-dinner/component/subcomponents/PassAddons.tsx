'use client';

import React from 'react';
import { CustomDropdown, type DropdownOption } from '@/app/(view)/common/component/CustomDropdown';
import type { PassTier } from '../../content';

const countOptions = (max: number): DropdownOption[] =>
  [...Array(max + 1)].map((_, i) => ({ label: i === 0 ? 'None' : String(i), value: String(i) }));

const TEACHER_OPTIONS = countOptions(10);
const CHILD_OPTIONS = countOptions(6);
const rupees = (amount: number) => `\u20B9${amount.toLocaleString('en-IN')}`;

interface PassAddonsProps {
  currentTier: PassTier | null;
  teachers: number;
  setTeachers: (num: number) => void;
  spouseName: string;
  setSpouseName: (name: string) => void;
  under12: number;
  setUnder12: (num: number) => void;
  above12: number;
  setAbove12: (num: number) => void;
}

export const PassAddons: React.FC<PassAddonsProps> = ({
  currentTier,
  teachers,
  setTeachers,
  spouseName,
  setSpouseName,
  under12,
  setUnder12,
  above12,
  setAbove12,
}) => {
  // Each add-on is switched on or off per pass in the admin panel; with none, the step is not shown.
  if (!currentTier || !(currentTier.teachers || currentTier.spouse || currentTier.children)) return null;

  return (
    <div id="dn-step2">
      <div className="cf-step">
        <span className="cf-num">2</span>
        <h3>Add-ons</h3>
      </div>

      {currentTier.teachers && (
        <div className="dn-sponsor">
          <span className="dn-sponsor-ico">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </span>
          <div className="dn-sponsor-t">
            <b>Sponsor a teacher</b>
            <span>{rupees(currentTier.teacherPrice ?? 5000)} per teacher</span>
          </div>
          <div className="field">
            <label htmlFor="ad-teachers" className="dn-sr">
              Number of teachers to sponsor
            </label>
            <CustomDropdown
              id="ad-teachers"
              name="teachers"
              value={String(teachers)}
              onChange={(val) => setTeachers(parseInt(val, 10) || 0)}
              options={TEACHER_OPTIONS}
              placeholder="None"
              ariaLabel="Number of teachers to sponsor"
            />
          </div>
        </div>
      )}

      <div className="dn-extras" id="dn-spouse" hidden={!currentTier.spouse}>
        <div className="field">
          <label htmlFor="ad-spouse">Spouse name</label>
          <input
            id="ad-spouse"
            name="spouse"
            type="text"
            placeholder="Please enter name"
            value={spouseName}
            onChange={(e) => setSpouseName(e.target.value)}
          />
        </div>
      </div>

      <div
        className="dn-extras dn-addons"
        id="dn-addons"
        hidden={!currentTier.children}
      >
        <h4>Children</h4>
        <div className="field-row">
          <div className="field">
            <label htmlFor="ad-under12">
              Children under 12 <span className="dn-note">{rupees(currentTier.under12Price ?? 2500)} per child</span>
            </label>
            <CustomDropdown
              id="ad-under12"
              name="under12"
              value={String(under12)}
              onChange={(val) => setUnder12(parseInt(val, 10) || 0)}
              options={CHILD_OPTIONS}
              placeholder="None"
              ariaLabel="Children under 12"
            />
          </div>
          <div className="field">
            <label htmlFor="ad-above12">
              Children above 12 <span className="dn-note">{rupees(currentTier.above12Price ?? 3000)} per child</span>
            </label>
            <CustomDropdown
              id="ad-above12"
              name="above12"
              value={String(above12)}
              onChange={(val) => setAbove12(parseInt(val, 10) || 0)}
              options={CHILD_OPTIONS}
              placeholder="None"
              ariaLabel="Children above 12"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default PassAddons;
