'use client';

import { useEffect, useState } from 'react';
import { otpContent } from '../content';
import { memberSignInService, type OtpPurpose, type SignInResponse } from '../services';

/** Email takes a few seconds to arrive; asking again sooner only replaces the code on its way. */
const RESEND_AFTER_SECONDS = 30;

export type OtpStage = 'identifier' | 'code';
export type OtpResult = SignInResponse & { data?: { resetToken?: string } };

/** Member ID / user ID / email / mobile → code emailed to the account → verified: for signing in, or for resetting a password. */
export function useOtpHandler(purpose: OtpPurpose, onVerified: (result: OtpResult) => void | Promise<void>) {
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<OtpStage>('identifier');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Where the code went, masked. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const cleanIdentifier = identifier.trim();

  const send = async () => {
    setError(null);
    if (!cleanIdentifier) {
      setError(otpContent.errors.noIdentifier);
      return;
    }
    setIsLoading(true);
    try {
      const email = await memberSignInService.sendOtp({ identifier: cleanIdentifier, purpose });
      setSentTo(email);
      setCode('');
      setStage('code');
      setResendIn(RESEND_AFTER_SECONDS);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : otpContent.errors.sendFailed);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void send();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = code.replace(/\s/g, '');
    if (!/^\d{6}$/.test(clean)) {
      setError(otpContent.errors.badCode);
      return;
    }
    setIsLoading(true);
    try {
      const result = await memberSignInService.verifyOtp({ identifier: cleanIdentifier, code: clean, purpose });
      await onVerified(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : otpContent.errors.verifyFailed);
      setIsLoading(false);
    }
  };

  /** Back to the identifier, keeping it, to fix a typo. */
  const changeIdentifier = () => {
    setStage('identifier');
    setCode('');
    setError(null);
    setSentTo(null);
  };

  return {
    identifier,
    setIdentifier,
    code,
    setCode: (value: string) => setCode(value.replace(/\D/g, '').slice(0, 6)),
    stage,
    isLoading,
    error,
    sentTo,
    resendIn,
    handleSend,
    handleVerify,
    resend: () => void send(),
    changeIdentifier,
  };
}

export default useOtpHandler;
