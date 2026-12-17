import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';

export function MfaSetupCard() {
  const { user, refreshUser, notify } = useStore();
  const [setupData, setSetupData] = useState<{
    secret: string;
    otpauthUrl: string;
    qrCodeDataUrl: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [showDisable, setShowDisable] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const startSetup = async () => {
    setBusy(true);
    setBackupCodes(null);
    try {
      const res = await apiRequest<{ secret: string; otpauthUrl: string; qrCodeDataUrl: string }>('/auth/mfa/setup', {
        method: 'POST',
      });
      setSetupData(res);
      setVerifyCode('');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to start MFA setup.');
    } finally {
      setBusy(false);
    }
  };

  const confirmEnable = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ mfaEnabled: boolean; backupCodes: string[] }>('/auth/mfa/enable', {
        method: 'POST',
        body: JSON.stringify({ code: verifyCode }),
      });
      setBackupCodes(res.backupCodes);
      setSetupData(null);
      setVerifyCode('');
      await refreshUser();
      notify('success', 'Google Authenticator MFA enabled!');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDisable = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/auth/mfa/disable', {
        method: 'POST',
        body: JSON.stringify({ code: disableCode }),
      });
      setShowDisable(false);
      setDisableCode('');
      setBackupCodes(null);
      await refreshUser();
      notify('info', 'Google Authenticator MFA disabled.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify('success', `${label} copied to clipboard.`);
    } catch {
      notify('error', 'Unable to copy automatically.');
    }
  };

  return (
    <div className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary">security</span>
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">
              Google Authenticator (2FA / MFA)
            </h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                user.mfaEnabled
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-100 text-amber-800 border border-amber-200'
              }`}
            >
              {user.mfaEnabled ? 'MFA Active' : 'Not Configured'}
            </span>
          </div>
          <p className="text-[13px] text-on-surface-variant mt-1">
            Protect your {user.role === 'customer' ? 'account' : `${user.role} console`} with 6-digit TOTP codes from
            Google Authenticator.
          </p>
        </div>

        {!user.mfaEnabled && !setupData && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void startSetup()}
            className="min-h-[42px] px-4 rounded-md bg-primary text-on-primary text-[13px] font-semibold hover:opacity-95 disabled:opacity-50"
          >
            {busy ? 'Generating QR...' : 'Setup Google Authenticator'}
          </button>
        )}

        {user.mfaEnabled && !showDisable && (
          <button
            type="button"
            onClick={() => setShowDisable(true)}
            className="min-h-[40px] px-4 rounded-md border border-outline-variant text-[13px] font-semibold text-on-surface hover:bg-surface-warm"
          >
            Disable MFA
          </button>
        )}
      </div>

      {setupData && (
        <div className="bg-surface-warm border border-outline-variant rounded-md p-4 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-4 flex flex-col items-center gap-2">
            <img
              src={setupData.qrCodeDataUrl}
              alt="Google Authenticator QR Code"
              className="w-44 h-44 rounded-md border border-outline-variant bg-white p-2"
            />
            <span className="text-[11px] text-on-surface-variant text-center">
              Scan in Google Authenticator app
            </span>
          </div>
          <div className="md:col-span-8 flex flex-col gap-3">
            <div>
              <div className="text-[12px] font-semibold text-on-surface">Or enter setup key manually:</div>
              <div className="mt-1 flex items-center gap-2">
                <code className="px-2.5 py-1.5 rounded bg-surface border border-outline-variant font-mono text-[12px] tracking-wider break-all">
                  {setupData.secret}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(setupData.secret, 'Setup key')}
                  className="px-2.5 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold shrink-0"
                >
                  Copy
                </button>
              </div>
            </div>

            <form onSubmit={confirmEnable} className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                required
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit code"
                className="min-h-[44px] w-48 px-3 rounded-md bg-surface border border-outline-variant font-mono text-[15px] tracking-widest text-center"
              />
              <button
                type="submit"
                disabled={busy || verifyCode.length !== 6}
                className="min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-[13px] font-semibold disabled:opacity-50"
              >
                {busy ? 'Verifying...' : 'Verify & Enable'}
              </button>
              <button
                type="button"
                onClick={() => setSetupData(null)}
                className="min-h-[44px] px-3 text-[13px] text-on-surface-variant hover:underline"
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}

      {backupCodes && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <strong className="text-[13px] text-emerald-900">
              Save these one-time backup codes in a safe place:
            </strong>
            <button
              type="button"
              onClick={() => void copyText(backupCodes.join('\n'), 'Backup codes')}
              className="px-3 py-1 rounded bg-emerald-700 text-white text-[12px] font-semibold"
            >
              Copy All
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {backupCodes.map((code) => (
              <code
                key={code}
                className="px-2 py-1 rounded bg-white border border-emerald-200 font-mono text-[12px] text-center text-emerald-950"
              >
                {code}
              </code>
            ))}
          </div>
        </div>
      )}

      {showDisable && (
        <form onSubmit={confirmDisable} className="bg-surface-warm border border-outline-variant rounded-md p-4 flex flex-wrap items-center gap-3">
          <span className="text-[13px] font-medium text-on-surface">
            Confirm 6-digit code to disable MFA:
          </span>
          <input
            type="text"
            required
            maxLength={6}
            value={disableCode}
            onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ''))}
            placeholder="6-digit code"
            className="min-h-[42px] w-40 px-3 rounded-md bg-surface border border-outline-variant font-mono text-center tracking-widest"
          />
          <button
            type="submit"
            disabled={busy || disableCode.length !== 6}
            className="min-h-[42px] px-4 rounded-md bg-red-700 text-white text-[13px] font-semibold disabled:opacity-50"
          >
            {busy ? 'Disabling...' : 'Confirm Disable'}
          </button>
          <button
            type="button"
            onClick={() => setShowDisable(false)}
            className="text-[13px] text-on-surface-variant hover:underline"
          >
            Cancel
          </button>
        </form>
      )}
    </div>
  );
}
