'use client';

import React from 'react';
import { otpContent } from '../../content';
import { useOtpHandler, type OtpResult } from '../../handler';
import type { OtpPurpose } from '../../services';

interface OtpFormProps {
  /** Prefix for the inputs' ids, so labels stay unique on the page. */
  idPrefix: string;
  purpose: OtpPurpose;
  /** Runs once the code is accepted; the form stays busy until the page moves on. */
  onVerified: (result: OtpResult) => void | Promise<void>;
  disabled?: boolean;
}

/** Step 1: the member's ID, user ID, email or mobile. Step 2: the code emailed to their account. */
export const OtpForm: React.FC<OtpFormProps> = ({ idPrefix, purpose, onVerified, disabled }) => {
  const otp = useOtpHandler(purpose, onVerified);
  const content = otpContent;
  const errorId = `${idPrefix}-error`;
  const submitText = purpose === 'reset' ? content.resetText : content.signInText;
  const submittingText = purpose === 'reset' ? content.resettingText : content.signingInText;

  if (otp.stage === 'identifier') {
    return (
      <form onSubmit={otp.handleSend} noValidate>
        <div className="field">
          <label htmlFor={`${idPrefix}-identifier`}>{content.identifierLabel}</label>
          <input
            id={`${idPrefix}-identifier`}
            name="identifier"
            type="text"
            required
            disabled={disabled}
            placeholder={content.identifierPlaceholder}
            autoComplete="username"
            value={otp.identifier}
            onChange={(e) => otp.setIdentifier(e.target.value)}
            aria-invalid={Boolean(otp.error)}
            aria-describedby={otp.error ? errorId : undefined}
          />
        </div>
        {otp.error && (
          <p className="si-alert" id={errorId} role="alert">
            {otp.error}
          </p>
        )}
        <button className="btn btn-primary si-wide" type="submit" disabled={otp.isLoading || disabled}>
          {otp.isLoading ? content.sendingText : content.sendText}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={otp.handleVerify} noValidate>
      <p className="si-otp-sent" role="status">
        <span className="si-otp-number">
          {content.sentTo} <b>{otp.sentTo}</b>
        </span>{' '}
        <span className="si-otp-number">
          {content.forAccount} <b>{otp.identifier.trim()}</b>
        </span>{' '}
        <button type="button" className="si-link" onClick={otp.changeIdentifier} disabled={otp.isLoading || disabled}>
          {content.changeNumberText}
        </button>
      </p>
      <div className="field">
        <label htmlFor={`${idPrefix}-code`}>{content.codeLabel}</label>
        <input
          id={`${idPrefix}-code`}
          name="code"
          className="si-otp-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          autoFocus
          disabled={disabled}
          placeholder={content.codePlaceholder}
          value={otp.code}
          onChange={(e) => otp.setCode(e.target.value)}
          aria-invalid={Boolean(otp.error)}
          aria-describedby={otp.error ? errorId : undefined}
        />
      </div>
      {otp.error && (
        <p className="si-alert" id={errorId} role="alert">
          {otp.error}
        </p>
      )}
      <button className="btn btn-primary si-wide" type="submit" disabled={otp.isLoading || disabled}>
        {otp.isLoading ? submittingText : submitText}
      </button>
      <div className="si-otp-meta">
        <button
          type="button"
          className="si-link"
          onClick={otp.resend}
          disabled={otp.resendIn > 0 || otp.isLoading || disabled}
        >
          {otp.resendIn > 0 ? content.resendInText.replace('{seconds}', String(otp.resendIn)) : content.resendText}
        </button>
      </div>
      <p className="si-otp-hint">{content.hint}</p>
    </form>
  );
};

export default OtpForm;
