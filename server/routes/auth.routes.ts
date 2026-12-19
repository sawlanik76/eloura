import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { validateBody } from '../middleware/validate.ts';
import {
  clearAuthCookies,
  getJwtSecret,
  issueAuthCookies,
  requireAuth,
} from '../middleware/auth.ts';
import { notificationService } from '../services/notification.service.ts';
import { cartService } from '../services/cart.service.ts';
import {
  buildOtpAuthUri,
  generateBase32Secret,
  renderQrCodeDataUrl,
  verifyTotpCode,
} from '../utils/totp.ts';
import { getTurnstilePublicConfig, verifyTurnstileToken } from '../utils/turnstile.ts';
import { hashPassword, verifyPassword } from '../utils/password.ts';
import { normalizeIndianStateName } from '../../shared/indiaAddressData.ts';

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    code: 'RATE_LIMITED',
    message: 'Too many verification attempts. Please wait a few minutes before retrying.',
    details: null,
  },
});

const sendOtpSchema = z.object({
  identifier: z.string().trim().min(5, 'Enter a valid email address or 10-digit mobile number.'),
  turnstileToken: z.string().trim().optional(),
});

const verifyOtpSchema = z.object({
  identifier: z.string().trim().min(5),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
  name: z.string().trim().min(2).max(80).optional(),
});

function normalizeIdentifier(raw: string): { type: 'email' | 'phone'; value: string } {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    const email = trimmed.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, 'INVALID_IDENTIFIER', 'Please enter a valid email address.');
    }
    return { type: 'email', value: email };
  }
  const digits = trimmed.replace(/\D/g, '');
  const phone10 = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(phone10)) {
    throw new AppError(400, 'INVALID_IDENTIFIER', 'Enter a valid Indian mobile number or email address.');
  }
  return { type: 'phone', value: `+91${phone10}` };
}

function hashOtp(identifier: string, code: string): string {
  return crypto.createHash('sha256').update(`${identifier}:${code}`).digest('hex');
}

async function issueUserLoginSession(
  req: Parameters<typeof issueAuthCookies>[0],
  res: Parameters<typeof issueAuthCookies>[1],
  user: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    role: string;
    loyaltyPoints: number;
    segment: string;
    mfaEnabled: boolean;
  }
) {
  const refreshPlain = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(refreshPlain).digest('hex');
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  await cartService.mergeGuestCartToUser(req.guestToken, user.id);

  issueAuthCookies(
    req,
    res,
    { userId: user.id, role: user.role, email: user.email },
    refreshPlain
  );

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    loyaltyPoints: user.loyaltyPoints,
    segment: user.segment,
    mfaEnabled: user.mfaEnabled,
  };
}

router.get('/security-config', (_req, res) => {
  res.json(getTurnstilePublicConfig());
});

router.post('/send-otp', otpLimiter, validateBody(sendOtpSchema), async (req, res, next) => {
  try {
    await verifyTurnstileToken(req.body.turnstileToken, req.ip);

    const norm = normalizeIdentifier(req.body.identifier);
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = hashOtp(norm.value, code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.otpChallenge.create({
      data: {
        identifier: norm.value,
        codeHash,
        expiresAt,
      },
    });

    await notificationService.send(
      norm.type === 'email' ? 'email' : 'sms',
      norm.value,
      'otp_login',
      { code }
    );

    const isMockChannel =
      norm.type === 'email'
        ? !process.env.RESEND_API_KEY && !process.env.SMTP_HOST
        : !process.env.WHATSAPP_API_TOKEN;
    res.json({
      sent: true,
      identifier: norm.value,
      channel: norm.type,
      expiresInSeconds: 600,
      ...(isMockChannel ? { devOtpHint: code } : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/verify-otp', otpLimiter, validateBody(verifyOtpSchema), async (req, res, next) => {
  try {
    const norm = normalizeIdentifier(req.body.identifier);
    const challenge = await prisma.otpChallenge.findFirst({
      where: {
        identifier: norm.value,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!challenge) {
      throw new AppError(400, 'OTP_NOT_FOUND', 'No active OTP found. Please request a new code.');
    }
    if (challenge.expiresAt < new Date()) {
      throw new AppError(400, 'OTP_EXPIRED', 'This verification code has expired. Please request a new one.');
    }
    if (challenge.attempts >= 5) {
      throw new AppError(429, 'OTP_LOCKED', 'Maximum verification attempts exceeded. Request a new code.');
    }

    const expectedHash = Buffer.from(challenge.codeHash, 'hex');
    const providedHash = Buffer.from(hashOtp(norm.value, req.body.code), 'hex');
    const matches =
      expectedHash.length === providedHash.length && crypto.timingSafeEqual(expectedHash, providedHash);

    if (!matches) {
      await prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AppError(400, 'INVALID_OTP', 'Incorrect verification code. Please check and try again.');
    }

    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { consumedAt: new Date() },
    });

    let user = await prisma.user.findFirst({
      where: norm.type === 'email' ? { email: norm.value } : { phone: norm.value },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name: req.body.name || 'Wool Patron',
          ...(norm.type === 'email' ? { email: norm.value } : { phone: norm.value }),
          role: 'customer',
          loyaltyPoints: 50,
          segment: 'new',
        },
      });
      await prisma.loyaltyTransaction.create({
        data: {
          userId: user.id,
          pointsDelta: 50,
          reason: 'Welcome Bonus on joining Eloura',
        },
      });
    }

    if (!user.isActive) {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Please contact the store owner.');
    }

    if (user.mfaEnabled && user.mfaSecret) {
      const mfaChallengeToken = jwt.sign(
        { userId: user.id, purpose: 'mfa_login' },
        getJwtSecret(),
        { expiresIn: '5m' }
      );
      res.json({
        mfaRequired: true,
        mfaChallengeToken,
        userPreview: { name: user.name, role: user.role },
      });
      return;
    }

    const safeUser = await issueUserLoginSession(req, res, user);
    res.json({ mfaRequired: false, user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/register',
  otpLimiter,
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email(),
      password: z.string().min(8).max(128),
      phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
      turnstileToken: z.string().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      await verifyTurnstileToken(req.body.turnstileToken, req.ip);

      const email = req.body.email.toLowerCase();
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists. Please sign in.');
      }

      const cleanPhone = req.body.phone ? req.body.phone.trim() : null;
      if (cleanPhone) {
        const phoneExists = await prisma.user.findUnique({ where: { phone: cleanPhone } });
        if (phoneExists) {
          throw new AppError(409, 'PHONE_EXISTS', 'An account with this phone number already exists.');
        }
      }

      const user = await prisma.user.create({
        data: {
          name: req.body.name,
          email,
          phone: cleanPhone,
          passwordHash: hashPassword(req.body.password),
          role: 'customer',
          loyaltyPoints: 50,
          segment: 'new',
        },
      });
      await prisma.loyaltyTransaction.create({
        data: {
          userId: user.id,
          pointsDelta: 50,
          reason: 'Welcome Bonus on joining Eloura',
        },
      });

      const safeUser = await issueUserLoginSession(req, res, user);
      res.status(201).json({ mfaRequired: false, user: safeUser });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login-password',
  otpLimiter,
  validateBody(
    z.object({
      email: z.string().trim().email(),
      password: z.string().min(1).max(128),
      turnstileToken: z.string().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      await verifyTurnstileToken(req.body.turnstileToken, req.ip);

      const email = req.body.email.toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || !verifyPassword(req.body.password, user.passwordHash)) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
      }
      if (!user.isActive) {
        throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Please contact the store owner.');
      }

      if (user.mfaEnabled && user.mfaSecret) {
        const mfaChallengeToken = jwt.sign(
          { userId: user.id, purpose: 'mfa_login' },
          getJwtSecret(),
          { expiresIn: '5m' }
        );
        res.json({
          mfaRequired: true,
          mfaChallengeToken,
          userPreview: { name: user.name, role: user.role },
        });
        return;
      }

      const safeUser = await issueUserLoginSession(req, res, user);
      res.json({
        mfaRequired: false,
        mfaSetupRecommended: ['owner', 'staff'].includes(user.role) && !user.mfaEnabled,
        user: safeUser,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/set-password',
  requireAuth,
  validateBody(z.object({ password: z.string().min(8).max(128) })),
  async (req, res, next) => {
    try {
      await prisma.user.update({
        where: { id: req.user!.id },
        data: { passwordHash: hashPassword(req.body.password) },
      });
      res.json({ updated: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/verify-mfa',
  otpLimiter,
  validateBody(
    z.object({
      mfaChallengeToken: z.string().min(20),
      code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit Google Authenticator code.'),
    })
  ),
  async (req, res, next) => {
    try {
      let decoded: { userId: string; purpose?: string };
      try {
        decoded = jwt.verify(req.body.mfaChallengeToken, getJwtSecret()) as {
          userId: string;
          purpose?: string;
        };
      } catch {
        throw new AppError(401, 'MFA_CHALLENGE_EXPIRED', 'MFA session expired. Please sign in again.');
      }

      if (decoded.purpose !== 'mfa_login' || !decoded.userId) {
        throw new AppError(401, 'INVALID_MFA_CHALLENGE', 'Invalid MFA challenge token.');
      }

      const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
      if (!user || !user.mfaEnabled || !user.mfaSecret) {
        throw new AppError(400, 'MFA_NOT_ENABLED', 'Google Authenticator MFA is not active for this account.');
      }

      const verification = verifyTotpCode(user.mfaSecret, req.body.code, user.mfaLastStep);
      if (!verification.valid) {
        throw new AppError(
          400,
          'INVALID_MFA_CODE',
          'Invalid or already-used Google Authenticator code. Wait for the next 6-digit code and retry.'
        );
      }

      await prisma.user.update({
        where: { id: user.id },
        data: { mfaLastStep: verification.step },
      });

      const safeUser = await issueUserLoginSession(req, res, user);
      res.json({ user: safeUser });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/mfa/setup', requireAuth, async (req, res, next) => {
  try {
    const accountLabel = req.user!.email || req.user!.phone || req.user!.name;
    const secret = generateBase32Secret(20);
    const otpAuthUri = buildOtpAuthUri(accountLabel, secret, 'Eloura');
    const qrDataUrl = await renderQrCodeDataUrl(otpAuthUri);
    const setupToken = jwt.sign(
      { userId: req.user!.id, purpose: 'mfa_setup', secret },
      getJwtSecret(),
      { expiresIn: '10m' }
    );

    res.json({
      setupToken,
      secret,
      qrDataUrl,
      accountLabel,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/mfa/confirm',
  requireAuth,
  validateBody(
    z.object({
      setupToken: z.string().min(20),
      code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from Google Authenticator.'),
    })
  ),
  async (req, res, next) => {
    try {
      let decoded: { userId: string; purpose?: string; secret?: string };
      try {
        decoded = jwt.verify(req.body.setupToken, getJwtSecret()) as {
          userId: string;
          purpose?: string;
          secret?: string;
        };
      } catch {
        throw new AppError(400, 'MFA_SETUP_EXPIRED', 'Authenticator setup session expired. Please generate a fresh QR code.');
      }

      if (decoded.purpose !== 'mfa_setup' || decoded.userId !== req.user!.id || !decoded.secret) {
        throw new AppError(403, 'INVALID_MFA_SETUP', 'Invalid authenticator setup token.');
      }

      const check = verifyTotpCode(decoded.secret, req.body.code);
      if (!check.valid) {
        throw new AppError(400, 'INVALID_MFA_CODE', 'The 6-digit code did not match. Check your phone time sync and try again.');
      }

      await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          mfaEnabled: true,
          mfaSecret: decoded.secret,
          mfaLastStep: check.step,
        },
      });

      res.json({ mfaEnabled: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/mfa/disable',
  requireAuth,
  validateBody(
    z.object({
      code: z.string().trim().regex(/^\d{6}$/, 'Enter your current 6-digit Google Authenticator code.'),
    })
  ),
  async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user || !user.mfaEnabled || !user.mfaSecret) {
        throw new AppError(400, 'MFA_NOT_ENABLED', 'Google Authenticator is not currently enabled.');
      }

      const check = verifyTotpCode(user.mfaSecret, req.body.code, user.mfaLastStep);
      if (!check.valid) {
        throw new AppError(400, 'INVALID_MFA_CODE', 'Invalid Google Authenticator code.');
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          mfaEnabled: false,
          mfaSecret: null,
          mfaLastStep: null,
        },
      });

      res.json({ mfaEnabled: false });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', async (req, res, next) => {
  try {
    const refreshPlain = req.cookies?.mw_refresh;
    if (typeof refreshPlain === 'string' && refreshPlain.length > 16) {
      const tokenHash = crypto.createHash('sha256').update(refreshPlain).digest('hex');
      await prisma.refreshToken.updateMany({
        where: { tokenHash },
        data: { revokedAt: new Date() },
      });
    }
    clearAuthCookies(req, res);
    res.json({ loggedOut: true });
  } catch (err) {
    next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    if (!req.user) {
      res.json({ user: null });
      return;
    }
    const full = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        loyaltyPoints: true,
        segment: true,
        emailPrefsOrderUpdates: true,
        emailPrefsPromotions: true,
        whatsappPrefsOrderUpdates: true,
        whatsappPrefsPromotions: true,
        mfaEnabled: true,
        addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
        loyaltyTransactions: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    res.json({
      user: full
        ? {
            ...full,
            rbacRoleId: req.user.rbacRoleId,
            rbacRoleName: req.user.rbacRoleName,
            rbacRoleSlug: req.user.rbacRoleSlug,
            isSuperAdmin: req.user.isSuperAdmin,
            staffMemberId: req.user.staffMemberId,
            effectivePermissions: req.user.effectivePermissions,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/me',
  requireAuth,
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().email().optional().or(z.literal('')),
      phone: z.string().trim().min(10).max(16).optional().or(z.literal('')),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          name: req.body.name,
          ...(req.body.email ? { email: req.body.email.toLowerCase() } : {}),
          ...(req.body.phone ? { phone: req.body.phone } : {}),
        },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          loyaltyPoints: true,
          segment: true,
          mfaEnabled: true,
        },
      });
      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/addresses',
  requireAuth,
  validateBody(
    z.object({
      fullName: z.string().trim().min(2).max(80),
      phone: z.string().trim().min(10).max(15),
      line1: z.string().trim().min(4).max(200),
      line2: z.string().trim().max(200).optional(),
      locality: z.string().trim().max(120).optional(),
      landmark: z.string().trim().max(160).optional(),
      city: z.string().trim().min(2).max(80),
      state: z.string().trim().min(2).max(80),
      pincode: z.string().trim().regex(/^[1-8][0-9]{5}$/, 'Valid 6-digit Indian pincode required'),
      isDefault: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { validateStateCityPincodeCombination, normalizeIndianStateName } = await import(
        '../../shared/indiaAddressData.ts'
      );
      const combo = validateStateCityPincodeCombination({
        pincode: req.body.pincode,
        state: req.body.state,
        city: req.body.city,
      });
      if (!combo.valid) {
        throw new AppError(400, 'INVALID_ADDRESS_COMBINATION', combo.reason || 'Invalid State, City, and PIN code.');
      }

      if (req.body.isDefault) {
        await prisma.address.updateMany({
          where: { userId: req.user!.id },
          data: { isDefault: false },
        });
      }
      const created = await prisma.address.create({
        data: {
          userId: req.user!.id,
          fullName: req.body.fullName,
          phone: req.body.phone,
          line1: req.body.line1,
          line2: req.body.line2 || [req.body.locality, req.body.landmark].filter(Boolean).join(', ') || null,
          locality: req.body.locality || null,
          landmark: req.body.landmark || null,
          city: req.body.city,
          state: normalizeIndianStateName(req.body.state) || req.body.state,
          pincode: req.body.pincode,
          isDefault: Boolean(req.body.isDefault),
        },
      });
      res.status(201).json({ address: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/preferences',
  requireAuth,
  validateBody(
    z.object({
      emailPrefsOrderUpdates: z.boolean().optional(),
      emailPrefsPromotions: z.boolean().optional(),
      whatsappPrefsOrderUpdates: z.boolean().optional(),
      whatsappPrefsPromotions: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          ...(req.body.emailPrefsOrderUpdates !== undefined
            ? { emailPrefsOrderUpdates: req.body.emailPrefsOrderUpdates }
            : {}),
          ...(req.body.emailPrefsPromotions !== undefined
            ? { emailPrefsPromotions: req.body.emailPrefsPromotions }
            : {}),
          ...(req.body.whatsappPrefsOrderUpdates !== undefined
            ? { whatsappPrefsOrderUpdates: req.body.whatsappPrefsOrderUpdates }
            : {}),
          ...(req.body.whatsappPrefsPromotions !== undefined
            ? { whatsappPrefsPromotions: req.body.whatsappPrefsPromotions }
            : {}),
        },
        select: {
          emailPrefsOrderUpdates: true,
          emailPrefsPromotions: true,
          whatsappPrefsOrderUpdates: true,
          whatsappPrefsPromotions: true,
        },
      });
      res.json({ preferences: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/addresses/:id',
  requireAuth,
  validateBody(
    z.object({
      fullName: z.string().trim().min(2).max(80).optional(),
      phone: z.string().trim().min(8).max(20).optional(),
      line1: z.string().trim().min(3).max(200).optional(),
      line2: z.string().trim().max(200).nullable().optional(),
      locality: z.string().trim().max(120).nullable().optional(),
      landmark: z.string().trim().max(120).nullable().optional(),
      city: z.string().trim().min(2).max(80).optional(),
      state: z.string().trim().min(2).max(80).optional(),
      pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.').optional(),
      isDefault: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const existing = await prisma.address.findFirst({
        where: { id: String(req.params.id), userId: req.user!.id },
      });
      if (!existing) {
        throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Saved address not found.');
      }

      if (req.body.isDefault) {
        await prisma.address.updateMany({
          where: { userId: req.user!.id },
          data: { isDefault: false },
        });
      }

      const updated = await prisma.address.update({
        where: { id: existing.id },
        data: {
          ...(req.body.fullName !== undefined ? { fullName: req.body.fullName } : {}),
          ...(req.body.phone !== undefined ? { phone: req.body.phone } : {}),
          ...(req.body.line1 !== undefined ? { line1: req.body.line1 } : {}),
          ...(req.body.line2 !== undefined ? { line2: req.body.line2 } : {}),
          ...(req.body.locality !== undefined ? { locality: req.body.locality } : {}),
          ...(req.body.landmark !== undefined ? { landmark: req.body.landmark } : {}),
          ...(req.body.city !== undefined ? { city: req.body.city } : {}),
          ...(req.body.state !== undefined
            ? { state: normalizeIndianStateName(req.body.state) || req.body.state }
            : {}),
          ...(req.body.pincode !== undefined ? { pincode: req.body.pincode } : {}),
          ...(req.body.isDefault !== undefined ? { isDefault: req.body.isDefault } : {}),
        },
      });
      res.json({ address: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/addresses/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.address.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (!existing) {
      throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Saved address not found.');
    }
    await prisma.address.delete({ where: { id: existing.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
