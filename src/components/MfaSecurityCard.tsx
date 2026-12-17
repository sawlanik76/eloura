import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function MfaSecurityCard() {
  const { user, refreshUser, notify } = useStore();
  const [setupData, setSetupData] = useState<{
    setupToken: string;
    secret: string;
    qrDataUrl: string;
    accountLabel: string;
  } | null>(null);
  const [code, setCode] = useState('');
  const [disableMode, setDisableMode] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const startSetup = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{
        setupToken: string;
        secret: string;
        qrDataUrl: string;
        accountLabel: string;
      }>('/auth/mfa/setup', { method: 'POST' });
      setSetupData(res);
      setCode('');
      setDisableMode(false);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to start Google Authenticator setup.');
    } finally {
      setBusy(false);
    }
  };

  const confirmSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    setBusy(true);
    try {
      await apiRequest('/auth/mfa/confirm', {
        method: 'POST',
        body: JSON.stringify({ setupToken: setupData.setupToken, code }),
      });
      await refreshUser();
      setSetupData(null);
      setCode('');
      notify('success', 'Google Authenticator MFA enabled for your account.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const disableMfa = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/auth/mfa/disable', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      await refreshUser();
      setDisableMode(false);
      setCode('');
      notify('info', 'Google Authenticator MFA disabled.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Could not disable MFA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface-warm p-5 rounded-md border border-outline-variant flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-lg font-semibold text-on-surface">
            Google Authenticator (MFA)
          </h2>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Require a 6-digit Google Authenticator code after OTP sign-in.
          </p>
        </div>
        <span
          className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold shrink-0 ${
            user.mfaEnabled
              ? 'bg-status-delivered-bg text-on-status-delivered'
              : 'bg-surface border border-outline-variant text-on-surface-variant'
          }`}
        >
          {user.mfaEnabled ? 'Active' : 'Off'}
        </span>
      </div>

      {!user.mfaEnabled && !setupData && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void startSetup()}
          className="min-h-[44px] px-4 rounded-md bg-primary text-on-primary text-xs font-semibold hover:opacity-95 disabled:opacity-50"
        >
          {busy ? 'Generating QR Code...' : 'Set Up Google Authenticator'}
        </button>
      )}

      {!user.mfaEnabled && setupData && (
        <form onSubmit={confirmSetup} className="flex flex-col gap-3 pt-1">
          <div className="p-3 rounded-md bg-surface border border-outline-variant flex flex-col items-center gap-2.5 text-center">
            <img
              src={setupData.qrDataUrl}
              alt="Scan with Google Authenticator"
              className="w-44 h-44 rounded-sm border border-outline-variant"
            />
            <div className="text-[11px] text-on-surface-variant">
              Scan this QR code in <strong>Google Authenticator</strong>, or enter key manually:
            </div>
            <div className="flex items-center gap-2 bg-surface-warm px-2.5 py-1.5 rounded-sm border border-outline-variant">
              <code className="font-mono text-[11px] font-semibold text-primary break-all">
                {setupData.secret}
              </code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(setupData.secret);
                  notify('success', 'Setup key copied.');
                }}
                className="text-[11px] font-semibold text-on-surface underline shrink-0"
              >
                Copy
              </button>
            </div>
          </div>

          <input
            type="text"
            required
            maxLength={6}
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter 6-digit code from app"
            className="min-h-[44px] px-3 rounded-md bg-surface border border-outline-variant text-sm font-mono tracking-widest text-center"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="flex-1 min-h-[42px] rounded-md bg-primary text-on-primary text-xs font-semibold disabled:opacity-50"
            >
              {busy ? 'Verifying...' : 'Verify & Enable MFA'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSetupData(null);
                setCode('');
              }}
              className="px-3 min-h-[42px] rounded-md border border-outline-variant text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {user.mfaEnabled && !disableMode && (
        <button
          type="button"
          onClick={() => {
            setDisableMode(true);
            setCode('');
          }}
          className="min-h-[40px] px-4 rounded-md border border-outline-variant text-xs font-semibold text-on-surface hover:border-error hover:text-error"
        >
          Disable Google Authenticator
        </button>
      )}

      {user.mfaEnabled && disableMode && (
        <form onSubmit={disableMfa} className="flex flex-col gap-2.5 pt-1">
          <input
            type="text"
            required
            maxLength={6}
            inputMode="numeric"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="Current 6-digit Authenticator code"
            className="min-h-[42px] px-3 rounded-md bg-surface border border-outline-variant text-sm font-mono tracking-widest text-center"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="flex-1 min-h-[40px] rounded-md bg-error text-white text-xs font-semibold disabled:opacity-50"
            >
              {busy ? 'Disabling...' : 'Confirm Disable'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDisableMode(false);
                setCode('');
              }}
              className="px-3 min-h-[40px] rounded-md border border-outline-variant text-xs font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
