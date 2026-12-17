import { AppError } from './errors.ts';

export function getTurnstilePublicConfig() {
  const siteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  const enabled = Boolean(siteKey && secretKey);
  return {
    turnstileEnabled: enabled,
    turnstileSiteKey: enabled ? siteKey : null,
  };
}

export async function verifyTurnstileToken(token?: string, remoteIp?: string): Promise<void> {
  const siteKey = (process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = (process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!siteKey || !secretKey) {
    // Turnstile keys not configured yet; pass cleanly until user adds API keys
    return;
  }

  if (!token || token.trim().length < 10) {
    throw new AppError(400, 'TURNSTILE_REQUIRED', 'Please complete the Cloudflare security check first.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const form = new URLSearchParams();
    form.set('secret', secretKey);
    form.set('response', token.trim());
    if (remoteIp) form.set('remoteip', remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new AppError(502, 'TURNSTILE_UNAVAILABLE', 'Unable to verify Cloudflare security challenge.');
    }

    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!data.success) {
      throw new AppError(400, 'TURNSTILE_FAILED', 'Cloudflare verification failed. Please retry.');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(502, 'TURNSTILE_TIMEOUT', 'Cloudflare verification timed out. Please retry.');
  } finally {
    clearTimeout(timeout);
  }
}
