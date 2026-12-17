import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function LoginPage() {
  const { refreshUser, refreshCart, refreshWishlist, notify } = useStore();
  const navigate = useNavigate();

  const [step, setStep] = useState<'identifier' | 'otp' | 'mfa'>('identifier');
  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [devHint, setDevHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const sendOtp = async (targetId?: string) => {
    const idToUse = (targetId ?? identifier).trim();
    if (!idToUse) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ sent: boolean; identifier: string; devOtpHint?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier: idToUse }),
      });
      setIdentifier(res.identifier);
      setDevHint(res.devOtpHint ?? null);
      if (res.devOtpHint) setCode(res.devOtpHint);
      setStep('otp');
      notify('success', `6-digit OTP sent to ${res.identifier}.`);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendOtp();
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ mfaRequired?: boolean; user: { role: string; name: string } }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier, code, ...(name.trim() ? { name: name.trim() } : {}) }),
      });
      if (res.mfaRequired) {
        setStep('mfa');
        notify('info', 'Enter your 6-digit Google Authenticator code.');
        return;
      }
      await Promise.all([refreshUser(), refreshCart(), refreshWishlist()]);
      notify('success', `Welcome back, ${res.user.name}!`);
      if (['owner', 'staff'].includes(res.user.role)) {
        navigate('/admin');
      } else {
        navigate('/account');
      }
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest<{ user: { role: string; name: string } }>('/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ code: mfaCode }),
      });
      await Promise.all([refreshUser(), refreshCart(), refreshWishlist()]);
      notify('success', `MFA verified. Welcome back, ${res.user.name}!`);
      if (['owner', 'staff'].includes(res.user.role)) {
        navigate('/admin');
      } else {
        navigate('/account');
      }
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Invalid authenticator code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto w-full px-4 py-12 sm:py-16">
      <div className="bg-surface-warm p-6 sm:p-8 rounded-md border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.06)] flex flex-col gap-5">
        <div>
          <span className="text-xs font-semibold text-primary">
            {step === 'mfa' ? 'Two-Factor Authentication' : 'Passwordless Sign In'}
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
                : 'Enter the 6-digit code from Google Authenticator (or an 8-character backup code).'}
          </p>
        </div>

        {step === 'identifier' ? (
          <form onSubmit={handleSendSubmit} className="flex flex-col gap-4">
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email or Mobile (+919876543210)"
              className="min-h-[48px] px-4 rounded-md bg-surface border border-outline-variant text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Sending OTP...' : 'Send Verification OTP'}
            </button>
          </form>
        ) : step === 'otp' ? (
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
        ) : (
          <form onSubmit={handleMfaSubmit} className="flex flex-col gap-4">
            <input
              type="text"
              required
              maxLength={12}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.toUpperCase())}
              placeholder="6-digit code or backup code"
              className="min-h-[48px] px-4 rounded-md bg-surface border border-outline-variant text-base font-mono tracking-widest text-center"
            />
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] rounded-md bg-primary text-on-primary font-label text-sm font-semibold hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Verifying MFA...' : 'Verify Authenticator'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMfaCode('');
                setStep('identifier');
              }}
              className="text-xs text-on-surface-variant hover:underline"
            >
              Start over
            </button>
          </form>
        )}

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
                onClick={() => void sendOtp(demo.id)}
                className="px-3 py-1.5 rounded-sm bg-secondary text-on-secondary text-xs font-semibold hover:bg-surface-container-high"
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
