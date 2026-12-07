'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/app/(view)/common/helper/routes';
import type { OtpResult } from './useOtpHandler';
import { memberSignInHelper } from '../helper';
import { memberSignInService } from '../services';

export type RecoveryMethod = 'email' | 'otp';

export function useForgotPasswordHandler() {
  const router = useRouter();
  const [method, setMethodState] = useState<RecoveryMethod>('email');
  const [identifier, setIdentifier] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!memberSignInHelper.validateUser(identifier)) {
      setError('Please enter your Member ID, User ID, Email ID, or Mobile number.');
      return;
    }

    setIsLoading(true);
    try {
      await memberSignInService.requestPasswordReset(identifier.trim());
      setSentTo(identifier.trim());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'We could not send the reset email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const setMethod = (next: RecoveryMethod) => {
    setMethodState(next);
    setError(null);
  };

  /** An emailed code was accepted: set the new password on the usual reset page, with its token. */
  const handleOtpVerified = (result: OtpResult) => {
    const token = result.data?.resetToken;
    if (!token) throw new Error('We could not start the password reset. Please try again.');
    router.push(`${ROUTES.RESET_PASSWORD}?token=${encodeURIComponent(token)}`);
  };

  /** Back to the form, keeping what was typed, to try other details. */
  const tryAgain = () => {
    setSentTo(null);
    setError(null);
  };

  return { method, setMethod, handleOtpVerified, identifier, setIdentifier, isLoading, error, sentTo, handleSubmit, tryAgain };
}

export default useForgotPasswordHandler;
