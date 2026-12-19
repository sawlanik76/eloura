import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.ts';
import { prisma } from '../db/prisma.ts';
import { resolveEffectivePermissions } from '../../shared/permissions.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  return process.env.JWT_SECRET || EPHEMERAL_SECRET;
}

export interface AuthTokenPayload {
  userId: string;
  role: string;
  email?: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        name: string;
        email: string | null;
        phone: string | null;
        role: string;
        isActive: boolean;
        mfaEnabled: boolean;
        loyaltyPoints: number;
        rbacRoleId: string | null;
        rbacRoleName: string | null;
        rbacRoleSlug: string | null;
        isSuperAdmin: boolean;
        staffMemberId: string | null;
        effectivePermissions: string[];
      };
      guestToken?: string;
    }
  }
}

export function getCookieOptions(req: Request, maxAgeMs: number) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: (isHttps ? 'none' : 'lax') as 'none' | 'lax',
    partitioned: isHttps,
    maxAge: maxAgeMs,
    path: '/',
  };
}

export function issueAuthCookies(req: Request, res: Response, user: AuthTokenPayload, refreshTokenPlain: string) {
  const accessToken = jwt.sign(user, getJwtSecret(), { expiresIn: '2h' });
  res.cookie('mw_access', accessToken, getCookieOptions(req, 2 * 60 * 60 * 1000));
  res.cookie('mw_refresh', refreshTokenPlain, getCookieOptions(req, 7 * 24 * 60 * 60 * 1000));
}

export function clearAuthCookies(req: Request, res: Response) {
  const opts = getCookieOptions(req, 0);
  res.clearCookie('mw_access', opts);
  res.clearCookie('mw_refresh', opts);
  res.clearCookie('mw_mfa_pending', opts);
}

export function issueMfaPendingCookie(req: Request, res: Response, userId: string) {
  const token = jwt.sign({ userId, purpose: 'mfa_pending' }, getJwtSecret(), { expiresIn: '5m' });
  res.cookie('mw_mfa_pending', token, getCookieOptions(req, 5 * 60 * 1000));
}

export function readMfaPendingUserId(req: Request): string | null {
  const token = req.cookies?.mw_mfa_pending;
  if (!token || typeof token !== 'string') return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as { userId?: string; purpose?: string };
    if (decoded.purpose === 'mfa_pending' && decoded.userId) {
      return decoded.userId;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearMfaPendingCookie(req: Request, res: Response) {
  res.clearCookie('mw_mfa_pending', getCookieOptions(req, 0));
}

export function ensureGuestToken(req: Request, res: Response): string {
  const existing = req.cookies?.mw_guest;
  if (typeof existing === 'string' && existing.length >= 16) {
    req.guestToken = existing;
    return existing;
  }
  const fresh = crypto.randomBytes(24).toString('hex');
  res.cookie('mw_guest', fresh, getCookieOptions(req, 30 * 24 * 60 * 60 * 1000));
  req.guestToken = fresh;
  return fresh;
}

export async function attachSession(req: Request, res: Response, next: NextFunction) {
  try {
    ensureGuestToken(req, res);

    const token =
      req.cookies?.mw_access ||
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : undefined);

    if (token) {
      try {
        const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
        const dbUser = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            isActive: true,
            mfaEnabled: true,
            loyaltyPoints: true,
            rbacRoleId: true,
            staffMemberId: true,
            allowPermissionsJson: true,
            denyPermissionsJson: true,
            rbacRole: {
              select: { id: true, name: true, slug: true, isSuperAdmin: true, permissionsJson: true },
            },
          },
        });
        if (dbUser && dbUser.isActive) {
          const isSuper = dbUser.role === 'owner' || Boolean(dbUser.rbacRole?.isSuperAdmin);
          const effectivePermissions = resolveEffectivePermissions({
            isSuperAdmin: isSuper,
            roleSlug: dbUser.rbacRole?.slug || dbUser.role,
            rolePermissions: dbUser.rbacRole ? (JSON.parse(dbUser.rbacRole.permissionsJson) as string[]) : [],
            allowPermissions: JSON.parse(dbUser.allowPermissionsJson || '[]') as string[],
            denyPermissions: JSON.parse(dbUser.denyPermissionsJson || '[]') as string[],
          });
          req.user = {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            phone: dbUser.phone,
            role: dbUser.role,
            isActive: dbUser.isActive,
            mfaEnabled: dbUser.mfaEnabled,
            loyaltyPoints: dbUser.loyaltyPoints,
            rbacRoleId: dbUser.rbacRoleId,
            rbacRoleName: dbUser.rbacRole?.name || (dbUser.role === 'owner' ? 'Owner (Super Admin)' : null),
            rbacRoleSlug: dbUser.rbacRole?.slug || dbUser.role,
            isSuperAdmin: isSuper,
            staffMemberId: dbUser.staffMemberId,
            effectivePermissions,
          };
        }
      } catch {
        // Access token expired/invalid — check refresh cookie transparently
        const refreshPlain = req.cookies?.mw_refresh;
        if (typeof refreshPlain === 'string' && refreshPlain.length > 16) {
          const tokenHash = crypto.createHash('sha256').update(refreshPlain).digest('hex');
          const stored = await prisma.refreshToken.findUnique({
            where: { tokenHash },
            include: { user: { include: { rbacRole: true } } },
          });
          if (stored && !stored.revokedAt && stored.expiresAt > new Date() && stored.user.isActive) {
            const isSuper = stored.user.role === 'owner' || Boolean(stored.user.rbacRole?.isSuperAdmin);
            const effectivePermissions = resolveEffectivePermissions({
              isSuperAdmin: isSuper,
              roleSlug: stored.user.rbacRole?.slug || stored.user.role,
              rolePermissions: stored.user.rbacRole
                ? (JSON.parse(stored.user.rbacRole.permissionsJson) as string[])
                : [],
              allowPermissions: JSON.parse(stored.user.allowPermissionsJson || '[]') as string[],
              denyPermissions: JSON.parse(stored.user.denyPermissionsJson || '[]') as string[],
            });
            req.user = {
              id: stored.user.id,
              name: stored.user.name,
              email: stored.user.email,
              phone: stored.user.phone,
              role: stored.user.role,
              isActive: stored.user.isActive,
              mfaEnabled: stored.user.mfaEnabled,
              loyaltyPoints: stored.user.loyaltyPoints,
              rbacRoleId: stored.user.rbacRoleId,
              rbacRoleName: stored.user.rbacRole?.name || (stored.user.role === 'owner' ? 'Owner (Super Admin)' : null),
              rbacRoleSlug: stored.user.rbacRole?.slug || stored.user.role,
              isSuperAdmin: isSuper,
              staffMemberId: stored.user.staffMemberId,
              effectivePermissions,
            };
            const newAccess = jwt.sign(
              { userId: stored.user.id, role: stored.user.role, email: stored.user.email },
              getJwtSecret(),
              { expiresIn: '2h' }
            );
            res.cookie('mw_access', newAccess, getCookieOptions(req, 2 * 60 * 60 * 1000));
          }
        }
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) {
    next(new AppError(401, 'UNAUTHORIZED', 'Please sign in with your OTP to continue.'));
    return;
  }
  next();
}

export function requireRole(allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to access this resource.'));
      return;
    }
    next();
  };
}

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (req.user.isSuperAdmin || req.user.effectivePermissions.includes(permission)) {
      next();
      return;
    }
    next(
      new AppError(403, 'FORBIDDEN_PERMISSION', `Missing required permission: ${permission}`, {
        requiredPermission: permission,
      })
    );
  };
}

export function requireAnyPermission(permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (req.user.isSuperAdmin || permissions.some((p) => req.user!.effectivePermissions.includes(p))) {
      next();
      return;
    }
    next(
      new AppError(403, 'FORBIDDEN_PERMISSION', `Missing one of required permissions: ${permissions.join(', ')}`, {
        requiredPermissions: permissions,
      })
    );
  };
}

export function csrfGuard(req: Request, _res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  // Webhook comes from payment provider with cryptographic signature instead of browser CSRF
  if (req.path === '/payments/webhook') {
    next();
    return;
  }
  const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();

  if (hasCustomHeader) {
    next();
    return;
  }

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  // Allow multipart uploads when same-origin referer matches host
  const referer = req.headers.referer;
  if (referer && host) {
    try {
      if (new URL(referer).host === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }

  next(new AppError(403, 'CSRF_REJECTED', 'Cross-site state-changing request rejected.'));
}
