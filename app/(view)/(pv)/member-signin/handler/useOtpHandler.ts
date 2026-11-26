'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_DIAL_CODE, type PhoneParts } from '@/app/(view)/common/helper/phone';
import { otpContent } from '../content';
import { memberSignInService, type OtpPurpose, type SignInResponse } from '../services';

/** Twilio takes a few seconds to deliver; asking again sooner only replaces the code on its way. */
const RESEND_AFTER_SECONDS = 30;

export type OtpStage = 'phone' | 'code';
export type OtpResult = SignInResponse & { data?: { resetToken?: string } };

/** Mobile number → texted code → verified: for signing in, or for resetting a password. */
export function useOtpHandler(purpose: OtpPurpose, onVerified: (result: OtpResult) => void | Promise<void>) {
  const [phone, setPhone] = useState<PhoneParts>({ code: DEFAULT_DIAL_CODE, number: '' });
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<OtpStage>('phone');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const mobile = phone.number.trim();

  const send = async () => {
    setError(null);
    if (!mobile) {
      setError(otpContent.errors.noNumber);
      return;
    }
    setIsLoading(true);
    try {
      const message = await memberSignInService.sendOtp({ countryCode: phone.code, mobile });
      setNotice(message);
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
      const result = await memberSignInService.verifyOtp({ countryCode: phone.code, mobile, code: clean, purpose });
      await onVerified(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : otpContent.errors.verifyFailed);
      setIsLoading(false);
    }
  };

  /** Back to the number, keeping it, to fix a typo. */
  const changeNumber = () => {
    setStage('phone');
    setCode('');
    setError(null);
    setNotice(null);
  };

  return {
    phone,
    setPhone,
    code,
    setCode: (value: string) => setCode(value.replace(/\D/g, '').slice(0, 6)),
    stage,
    isLoading,
    error,
    notice,
    resendIn,
    handleSend,
    handleVerify,
    resend: () => void send(),
    changeNumber,
  };
}

export default useOtpHandler;
