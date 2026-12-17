import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { TurnstileWidget } from '../components/TurnstileWidget';

export function LoginPage() {
  const { refreshUser, refreshCart, refreshWishlist, notify } = useStore();
  const navigate = useNavigate();

  const [step, setStep] = useState<'identifier' | 'otp' | 'mfa'>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaChallengeToken, setMfaChallengeToken] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [devHint, setDevHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTurnstileToken = useCallback((token: string) => setTurnstileToken(token), []);
  const handleTurnstileConfig = useCallback((enabled: boolean) => setTurnstileEnabled(enabled), []);

  const sendOtp = async (targetId?: string) => {
    const idToUse = (targetId ?? identifier).trim();
    if (!idToUse) return;
    if (turnstileEnabled && !turnstileToken) {
      notify('error', 'Please complete the Cloudflare security check before requesting an OTP.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; identifier: string; devOtpHint?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: idToUse,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      setIdentifier(res.identifier);
      setDevHint(res.devOtpHint ?? null);
      if (res.devOtpHint) setCode(res.devOtpHint);
      setStep('otp');
      setTurnstileResetKey((k) => k + 1);
      notify('success', `6-digit OTP sent to ${res.identifier}.`);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      notify('error', err instanceof ApiError ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendOtp();
  };

  const finalizeLoginSuccess = async (user: { role: string; name: string }) => {
    await Promise.all([refreshUser(), refreshCart(), refreshWishlist()]);
    notify('success', `Welcome back, ${user.name}!`);
    if (['owner', 'staff'].includes(user.role)) {
      navigate('/admin');
    } else {
      navigate('/account');
    }
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{
        mfaRequired?: boolean;
        mfaChallengeToken?: string;
        user?: { role: string; name: string };
      }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier, code, ...(name.trim() ? { name: name.trim() } : {}) }),
      });

      if (res.mfaRequired && res.mfaChallengeToken) {
        setMfaChallengeToken(res.mfaChallengeToken);
        setMfaCode('');
        setStep('mfa');
        notify('info', 'Enter the 6-digit code from Google Authenticator to finish signing in.');
        return;
      }

      if (res.user) {
        await finalizeLoginSuccess(res.user);
      }
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyMfaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ user: { role: string; name: string } }>('/auth/verify-mfa', {
        method: 'POST',
        body: JSON.stringify({ mfaChallengeToken, code: mfaCode }),
      });
      await finalizeLoginSuccess(res.user);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Google Authenticator verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto w-full px-4 py-12 sm:py-16">
      <div className="bg-surface-warm p-6 sm:p-8 rounded-md border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.06)] flex flex-col gap-5">
        <div>
          <span className="text-xs font-semibold text-primary">
            {step === 'mfa' ? '2-Step Authenticator Check' : 'Passwordless Sign In'}
          </span>
          <h1 className="font-display text-[28px] font-semibold text-on-surface mt-1">
            {step === 'identifier'
              ? 'Sign In with OTP'
              : step === 'otp'
              ? 'Enter 6-Digit Code'
              : 'Google Authenticator'}
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {step === 'identifier'
              ? 'Sign in using your email or Indian mobile number. Your shopping bag merges automatically.'
              : step === 'otp'
              ? `Verification code sent to ${identifier}`
              : 'Open Google Authenticator and enter your current 6-digit security code.'}
          </p>
        </div>

        {step === 'identifier' && (
          <form onSubmit={handleSendSubmit} className="flex flex-col gap-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email or Mobile (+919876543210)"
              className="min-h-[48px] px-4 rounded-md bg-surface border border-outline-variant text-sm"
            />
            <TurnstileWidget
              onTokenChange={handleTurnstileToken}
              onConfigLoaded={handleTurnstileConfig}
              resetTrigger={turnstileResetKey}
            />
            <button
              type="submit"
              disabled={loading || (turnstileEnabled && !turnstileToken)}
              className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Sending OTP...' : 'Send Verification OTP'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifySubmit} className="flex flex-col gap-4">
            {devHint && (
              <div className="p-3 rounded-sm bg-secondary-container border border-outline-variant text-xs text-on-secondary-container">
                Demo OTP (mock SMS/email adapter): <strong className="font-mono text-sm text-primary">{devHint}</strong>
              </div>
            )}
            <input
              type="text"
              required
              maxLength={6}
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="6-digit OTP"
              className="min-h-[48px] px-4 rounded-md bg-surface border border-outline-variant text-base font-mono tracking-widest text-center"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name (if new patron)"
              className="min-h-[44px] px-4 rounded-md bg-surface border border-outline-variant text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify & Continue'}
            </button>
            <button
              type="button"
              onClick={() => setStep('identifier')}
              className="text-xs text-on-surface-variant hover:underline"
            >
              Use another email or mobile number
            </button>
          </form>
        )}

        {step === 'mfa' && (
          <form onSubmit={handleVerifyMfaSubmit} className="flex flex-col gap-4">
            <div className="p-3 rounded-sm bg-surface border border-outline-variant flex items-center gap-2.5 text-xs text-on-surface-variant">
              <span className="material-symbols-outlined text-[20px] text-primary shrink-0">phonelink_lock</span>
              <span>Google Authenticator MFA is enabled on <strong>{identifier}</strong>.</span>
            </div>
            <input
              type="text"
              required
              autoFocus
              maxLength={6}
              inputMode="numeric"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="min-h-[52px] px-4 rounded-md bg-surface border border-outline-variant text-lg font-mono tracking-[0.35em] text-center"
            />
            <button
              type="submit"
              disabled={loading || mfaCode.length !== 6}
              className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Verifying Authenticator...' : 'Verify Google Authenticator'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('identifier');
                setMfaChallengeToken('');
                setMfaCode('');
              }}
              className="text-xs text-on-surface-variant hover:underline"
            >
              Start over
            </button>
          </form>
        )}

        {step === 'identifier' && (
          <div className="border-t border-outline-variant pt-4 flex flex-col gap-2">
            <span className="text-xs font-semibold text-on-surface-variant">Quick Demo Accounts (Real OTP Flow):</span>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Customer (Ananya)', id: 'ananya.sharma@example.com' },
                { label: 'Owner Admin', id: 'owner@eloura.in' },
                { label: 'Staff Admin', id: 'staff@eloura.in' },
              ].map((demo) => (
                <button
                  key={demo.id}
                  type="button"
                  disabled={loading || (turnstileEnabled && !turnstileToken)}
                  onClick={() => void sendOtp(demo.id)}
                  className="px-3 py-1.5 rounded-sm bg-secondary text-on-secondary text-xs font-semibold hover:bg-surface-container-high disabled:opacity-50"
                >
                  {demo.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
