import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { validateBody } from '../middleware/validate.ts';
import {
  clearAuthCookies,
  clearMfaPendingCookie,
  issueAuthCookies,
  issueMfaPendingCookie,
  readMfaPendingUserId,
  requireAuth,
} from '../middleware/auth.ts';
import {
  buildOtpAuthUri,
  buildQrCodeDataUrl,
  generateBackupCodes,
  generateBase32Secret,
  hashBackupCode,
  verifyTotpCode,
} from '../utils/totp.ts';
import { notificationService } from '../services/notification.service.ts';
import { cartService } from '../services/cart.service.ts';

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    code: 'RATE_LIMITED',
    message: 'Too many OTP requests. Please wait a few minutes before retrying.',
    details: null,
  },
});

const sendOtpSchema = z.object({
  identifier: z.string().trim().min(5, 'Enter a valid email address or 10-digit mobile number.'),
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

router.post('/send-otp', otpLimiter, validateBody(sendOtpSchema), async (req, res, next) => {
  try {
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

    const isMockChannel = !process.env.WHATSAPP_API_TOKEN && !process.env.SMTP_HOST;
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

    // Enforce Google Authenticator MFA when enabled for owner/staff (or any user with MFA enabled)
    if (user.mfaEnabled && user.mfaSecret) {
      issueMfaPendingCookie(req, res, user.id);
      res.json({
        mfaRequired: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          mfaEnabled: true,
        },
      });
      return;
    }

    const refreshPlain = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(refreshPlain).digest('hex');
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await cartService.mergeGuestCartToUser(req.guestToken, user.id);

    issueAuthCookies(
      req,
      res,
      { userId: user.id, role: user.role, email: user.email },
      refreshPlain
    );

    res.json({
      mfaRequired: false,
      mfaSetupRecommended: ['owner', 'staff'].includes(user.role) && !user.mfaEnabled,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isActive: user.isActive,
        mfaEnabled: user.mfaEnabled,
        loyaltyPoints: user.loyaltyPoints,
        segment: user.segment,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/mfa/verify',
  otpLimiter,
  validateBody(z.object({ code: z.string().trim().min(6).max(12) })),
  async (req, res, next) => {
    try {
      const pendingUserId = readMfaPendingUserId(req);
      if (!pendingUserId) {
        throw new AppError(401, 'MFA_SESSION_EXPIRED', 'MFA session expired. Please verify OTP again.');
      }

      const user = await prisma.user.findUnique({ where: { id: pendingUserId } });
      if (!user || !user.isActive) {
        throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Account not found or suspended.');
      }
      if (!user.mfaEnabled || !user.mfaSecret) {
        throw new AppError(400, 'MFA_NOT_ENABLED', 'MFA is not enabled for this account.');
      }

      const rawCode = req.body.code.trim();
      let verified = verifyTotpCode(user.mfaSecret, rawCode);

      // Allow single-use backup code fallback
      if (!verified && user.mfaBackupCodesJson) {
        const storedHashes = JSON.parse(user.mfaBackupCodesJson) as string[];
        const targetHash = hashBackupCode(rawCode);
        const matchIdx = storedHashes.indexOf(targetHash);
        if (matchIdx !== -1) {
          verified = true;
          storedHashes.splice(matchIdx, 1);
          await prisma.user.update({
            where: { id: user.id },
            data: { mfaBackupCodesJson: JSON.stringify(storedHashes) },
          });
        }
      }

      if (!verified) {
        throw new AppError(400, 'INVALID_MFA_CODE', 'Invalid Google Authenticator or backup code.');
      }

      clearMfaPendingCookie(req, res);

      const refreshPlain = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(refreshPlain).digest('hex');
      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      await cartService.mergeGuestCartToUser(req.guestToken, user.id);

      issueAuthCookies(
        req,
        res,
        { userId: user.id, role: user.role, email: user.email },
        refreshPlain
      );

      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
          mfaEnabled: user.mfaEnabled,
          loyaltyPoints: user.loyaltyPoints,
          segment: user.segment,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/mfa/setup', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    const secret = generateBase32Secret(20);
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: secret },
    });

    const label = user.email || user.phone || user.name;
    const otpauthUrl = buildOtpAuthUri(label, secret, 'Eloura');
    const qrCodeDataUrl = await buildQrCodeDataUrl(otpauthUrl);

    res.json({ secret, otpauthUrl, qrCodeDataUrl });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/mfa/enable',
  requireAuth,
  validateBody(z.object({ code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from Google Authenticator') })),
  async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user || !user.mfaSecret) {
        throw new AppError(400, 'MFA_SETUP_REQUIRED', 'Start MFA setup first to generate a QR code.');
      }

      if (!verifyTotpCode(user.mfaSecret, req.body.code)) {
        throw new AppError(400, 'INVALID_MFA_CODE', 'Code did not match. Check your phone clock and try again.');
      }

      const { plain, hashed } = generateBackupCodes(8);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          mfaEnabled: true,
          mfaBackupCodesJson: JSON.stringify(hashed),
        },
      });

      res.json({ mfaEnabled: true, backupCodes: plain });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/mfa/disable',
  requireAuth,
  validateBody(z.object({ code: z.string().trim().min(6).max(12) })),
  async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user || !user.mfaEnabled || !user.mfaSecret) {
        throw new AppError(400, 'MFA_NOT_ENABLED', 'MFA is not currently enabled.');
      }

      if (!verifyTotpCode(user.mfaSecret, req.body.code)) {
        throw new AppError(400, 'INVALID_MFA_CODE', 'Invalid Google Authenticator code.');
      }

      await prisma.user.update({
        where: { id: user.id },
        data: {
          mfaEnabled: false,
          mfaSecret: null,
          mfaBackupCodesJson: null,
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
        isActive: true,
        mfaEnabled: true,
        lastLoginAt: true,
        loyaltyPoints: true,
        segment: true,
        createdAt: true,
        updatedAt: true,
        addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
        loyaltyTransactions: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    res.json({ user: full });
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
