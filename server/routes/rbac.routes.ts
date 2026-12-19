import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { requireAnyPermission, requirePermission } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_MODULES,
  SENSITIVE_PERMISSION_KEYS,
  resolveEffectivePermissions,
} from '../../shared/permissions.ts';

const router = Router();
const VALID_PERMISSIONS_SET = new Set(ALL_PERMISSION_KEYS);

async function recordRbacAudit(
  actor: { id: string; email: string | null },
  action: string,
  entityType: string,
  entityId: string,
  details: unknown
) {
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email || 'unknown',
      action,
      entityType,
      entityId,
      detailsJson: JSON.stringify(details),
    },
  });
}

function sanitizePermissions(keys: string[]): string[] {
  return Array.from(new Set(keys.filter((k) => VALID_PERMISSIONS_SET.has(k))));
}

function assertNoPrivilegeEscalation(
  actor: { isSuperAdmin: boolean; effectivePermissions: string[] },
  requestedPermissions: string[]
) {
  if (actor.isSuperAdmin) return;
  const actorSet = new Set(actor.effectivePermissions);
  const unauthorized = requestedPermissions.filter((k) => !actorSet.has(k));
  if (unauthorized.length > 0) {
    throw new AppError(
      403,
      'PRIVILEGE_ESCALATION_BLOCKED',
      `You cannot grant permissions you do not hold: ${unauthorized.slice(0, 3).join(', ')}`
    );
  }
}

router.get('/registry', (_req, res) => {
  res.json({
    modules: PERMISSION_MODULES,
    allPermissions: ALL_PERMISSION_KEYS,
    sensitivePermissions: Array.from(SENSITIVE_PERMISSION_KEYS),
  });
});

// Roles CRUD
router.get('/roles', requireAnyPermission(['access.view_users', 'access.manage_roles']), async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({
      orderBy: [{ isSuperAdmin: 'desc' }, { isSystem: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { users: true } } },
    });
    res.json({
      roles: roles.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        description: r.description,
        isSystem: r.isSystem,
        isSuperAdmin: r.isSuperAdmin,
        permissions: r.isSuperAdmin ? ALL_PERMISSION_KEYS : (JSON.parse(r.permissionsJson || '[]') as string[]),
        userCount: r._count.users,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const roleCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).default(''),
  permissions: z.array(z.string()).default([]),
});

router.post('/roles', requirePermission('access.manage_roles'), validateBody(roleCreateSchema), async (req, res, next) => {
  try {
    const cleanPermissions = sanitizePermissions(req.body.permissions);
    assertNoPrivilegeEscalation(req.user!, cleanPermissions);

    const slugBase = req.body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${slugBase || 'role'}-${crypto.randomBytes(2).toString('hex')}`;

    const existingName = await prisma.role.findUnique({ where: { name: req.body.name } });
    if (existingName) {
      throw new AppError(409, 'ROLE_EXISTS', `A role named "${req.body.name}" already exists.`);
    }

    const created = await prisma.role.create({
      data: {
        name: req.body.name,
        slug,
        description: req.body.description,
        isSystem: false,
        isSuperAdmin: false,
        permissionsJson: JSON.stringify(cleanPermissions),
      },
    });

    await recordRbacAudit(req.user!, 'RBAC_CREATE_ROLE', 'Role', created.id, {
      name: created.name,
      permissionCount: cleanPermissions.length,
    });

    res.status(201).json({
      role: {
        ...created,
        permissions: cleanPermissions,
        userCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/roles/:id/duplicate', requirePermission('access.manage_roles'), async (req, res, next) => {
  try {
    const source = await prisma.role.findUnique({ where: { id: String(req.params.id) } });
    if (!source) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found.');

    const sourcePerms = source.isSuperAdmin
      ? ALL_PERMISSION_KEYS
      : sanitizePermissions(JSON.parse(source.permissionsJson || '[]') as string[]);
    assertNoPrivilegeEscalation(req.user!, sourcePerms);

    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const copyName = `${source.name.replace(/\s*\(Super Admin\)$/i, '')} Copy ${suffix}`;
    const copySlug = `${source.slug}-copy-${suffix.toLowerCase()}`;

    const created = await prisma.role.create({
      data: {
        name: copyName,
        slug: copySlug,
        description: source.description,
        isSystem: false,
        isSuperAdmin: false,
        permissionsJson: JSON.stringify(sourcePerms),
      },
    });

    await recordRbacAudit(req.user!, 'RBAC_DUPLICATE_ROLE', 'Role', created.id, {
      sourceRoleId: source.id,
      sourceRoleName: source.name,
      newName: created.name,
    });

    res.status(201).json({
      role: {
        ...created,
        permissions: sourcePerms,
        userCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/roles/:id',
  requirePermission('access.manage_roles'),
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(60).optional(),
      description: z.string().trim().max(240).optional(),
      permissions: z.array(z.string()).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const target = await prisma.role.findUnique({ where: { id: String(req.params.id) } });
      if (!target) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found.');

      if (target.isSuperAdmin || target.slug === 'owner') {
        throw new AppError(
          403,
          'OWNER_ROLE_PROTECTED',
          'The Owner (Super Admin) role is protected and its privileges cannot be reduced or modified.'
        );
      }

      const nextPermissions =
        req.body.permissions !== undefined ? sanitizePermissions(req.body.permissions) : undefined;
      if (nextPermissions) {
        assertNoPrivilegeEscalation(req.user!, nextPermissions);
      }

      const updated = await prisma.role.update({
        where: { id: target.id },
        data: {
          ...(req.body.name !== undefined && !target.isSystem ? { name: req.body.name } : {}),
          ...(req.body.description !== undefined ? { description: req.body.description } : {}),
          ...(nextPermissions !== undefined ? { permissionsJson: JSON.stringify(nextPermissions) } : {}),
        },
        include: { _count: { select: { users: true } } },
      });

      const finalPerms = JSON.parse(updated.permissionsJson || '[]') as string[];
      await recordRbacAudit(req.user!, 'RBAC_UPDATE_ROLE', 'Role', updated.id, {
        roleName: updated.name,
        permissionCount: finalPerms.length,
        sensitiveGranted: finalPerms.filter((k) => SENSITIVE_PERMISSION_KEYS.has(k)),
      });

      res.json({
        role: {
          ...updated,
          permissions: finalPerms,
          userCount: updated._count.users,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/roles/:id', requirePermission('access.manage_roles'), async (req, res, next) => {
  try {
    const target = await prisma.role.findUnique({
      where: { id: String(req.params.id) },
      include: { _count: { select: { users: true } } },
    });
    if (!target) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found.');
    if (target.isSuperAdmin || target.isSystem) {
      throw new AppError(403, 'SYSTEM_ROLE_PROTECTED', 'Built-in system and Owner roles cannot be deleted.');
    }
    if (target._count.users > 0) {
      throw new AppError(
        400,
        'ROLE_IN_USE',
        `Reassign ${target._count.users} user(s) to another role before deleting "${target.name}".`
      );
    }

    await prisma.role.delete({ where: { id: target.id } });
    await recordRbacAudit(req.user!, 'RBAC_DELETE_ROLE', 'Role', target.id, { name: target.name });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// People & Access Users (linked cleanly to HRMS StaffMember)
router.get('/users', requirePermission('access.view_users'), async (_req, res, next) => {
  try {
    const [users, unlinkedStaff] = await Promise.all([
      prisma.user.findMany({
        where: {
          OR: [{ role: { in: ['owner', 'staff'] } }, { rbacRoleId: { not: null } }, { staffMemberId: { not: null } }],
        },
        include: {
          rbacRole: true,
          staffMember: true,
          refreshTokens: {
            where: { revokedAt: null, expiresAt: { gt: new Date() } },
            select: { id: true },
          },
        },
        orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.staffMember.findMany({
        where: { accessUser: null },
        orderBy: { name: 'asc' },
      }),
    ]);

    res.json({
      users: users.map((u) => {
        const allow = JSON.parse(u.allowPermissionsJson || '[]') as string[];
        const deny = JSON.parse(u.denyPermissionsJson || '[]') as string[];
        const rolePerms = u.rbacRole ? (JSON.parse(u.rbacRole.permissionsJson || '[]') as string[]) : [];
        const isSuper = u.role === 'owner' || Boolean(u.rbacRole?.isSuperAdmin);
        const effectivePermissions = resolveEffectivePermissions({
          isSuperAdmin: isSuper,
          roleSlug: u.rbacRole?.slug || u.role,
          rolePermissions: rolePerms,
          allowPermissions: allow,
          denyPermissions: deny,
        });
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          role: u.role,
          isSuperAdmin: isSuper,
          isActive: u.isActive,
          mfaEnabled: u.mfaEnabled,
          lastLoginAt: u.lastLoginAt,
          rbacRoleId: u.rbacRoleId,
          rbacRole: u.rbacRole
            ? {
                id: u.rbacRole.id,
                name: u.rbacRole.name,
                slug: u.rbacRole.slug,
                isSuperAdmin: u.rbacRole.isSuperAdmin,
              }
            : null,
          staffMemberId: u.staffMemberId,
          staffMember: u.staffMember
            ? {
                id: u.staffMember.id,
                employeeCode: u.staffMember.employeeCode,
                name: u.staffMember.name,
                roleTitle: u.staffMember.roleTitle,
                hub: u.staffMember.hub,
                status: u.staffMember.status,
              }
            : null,
          allowPermissions: allow,
          denyPermissions: deny,
          effectivePermissions,
          activeSessionsCount: u.refreshTokens.length,
          createdAt: u.createdAt,
        };
      }),
      unlinkedStaff: unlinkedStaff.map((s) => ({
        id: s.id,
        employeeCode: s.employeeCode,
        name: s.name,
        roleTitle: s.roleTitle,
        hub: s.hub,
        phone: s.phone,
        status: s.status,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const accessUserCreateSchema = z
  .object({
    staffMemberId: z.string().optional().nullable(),
    name: z.string().trim().min(2).max(80).optional(),
    email: z.string().trim().email().optional().or(z.literal('')),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
    rbacRoleId: z.string().min(1),
  })
  .refine((d) => Boolean(d.email || d.phone || d.staffMemberId), {
    message: 'Email, phone, or linked HRMS employee is required.',
  });

router.post(
  '/users',
  requirePermission('access.manage_users'),
  validateBody(accessUserCreateSchema),
  async (req, res, next) => {
    try {
      const targetRole = await prisma.role.findUnique({ where: { id: req.body.rbacRoleId } });
      if (!targetRole) throw new AppError(404, 'ROLE_NOT_FOUND', 'Selected role not found.');

      if ((targetRole.isSuperAdmin || targetRole.slug === 'owner') && !req.user!.isSuperAdmin) {
        throw new AppError(403, 'OWNER_ONLY', 'Only the Owner (Super Admin) can assign the Owner role.');
      }

      const rolePerms = JSON.parse(targetRole.permissionsJson || '[]') as string[];
      if (!targetRole.isSuperAdmin) {
        assertNoPrivilegeEscalation(req.user!, rolePerms);
      }

      let staffRecord = null;
      if (req.body.staffMemberId) {
        staffRecord = await prisma.staffMember.findUnique({
          where: { id: req.body.staffMemberId },
          include: { accessUser: true },
        });
        if (!staffRecord) throw new AppError(404, 'STAFF_NOT_FOUND', 'HRMS employee record not found.');
        if (staffRecord.accessUser) {
          throw new AppError(409, 'STAFF_ALREADY_LINKED', 'This HRMS employee already has a system access profile.');
        }
      }

      const finalName = req.body.name || staffRecord?.name || 'Eloura Staff';
      const cleanEmail = req.body.email ? req.body.email.toLowerCase() : null;
      const cleanPhone = req.body.phone || staffRecord?.phone || null;

      if (!cleanEmail && !cleanPhone) {
        throw new AppError(400, 'CONTACT_REQUIRED', 'Email or phone number is required for OTP sign-in.');
      }

      if (cleanEmail) {
        const dup = await prisma.user.findUnique({ where: { email: cleanEmail } });
        if (dup) throw new AppError(409, 'DUPLICATE_EMAIL', 'An account with this email already exists.');
      }
      if (cleanPhone) {
        const dup = await prisma.user.findUnique({ where: { phone: cleanPhone } });
        if (dup) throw new AppError(409, 'DUPLICATE_PHONE', 'An account with this phone number already exists.');
      }

      const created = await prisma.user.create({
        data: {
          name: finalName,
          email: cleanEmail,
          phone: cleanPhone,
          role: targetRole.isSuperAdmin ? 'owner' : 'staff',
          rbacRoleId: targetRole.id,
          staffMemberId: staffRecord?.id ?? null,
          isActive: true,
        },
      });

      await recordRbacAudit(req.user!, 'RBAC_CREATE_ACCESS_USER', 'User', created.id, {
        name: created.name,
        roleName: targetRole.name,
        staffMemberId: staffRecord?.id ?? null,
      });

      res.status(201).json({ user: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/users/:id',
  requireAnyPermission(['access.manage_users', 'access.assign_overrides']),
  validateBody(
    z.object({
      rbacRoleId: z.string().min(1).optional(),
      isActive: z.boolean().optional(),
      staffMemberId: z.string().nullable().optional(),
      allowPermissions: z.array(z.string()).optional(),
      denyPermissions: z.array(z.string()).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const target = await prisma.user.findUnique({
        where: { id: String(req.params.id) },
        include: { rbacRole: true },
      });
      if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Access profile not found.');

      const targetIsOwner = target.role === 'owner' || Boolean(target.rbacRole?.isSuperAdmin);
      if (targetIsOwner) {
        throw new AppError(
          403,
          'OWNER_PROTECTED',
          'Owner (Super Admin) account is protected against suspension, role demotion, or permission reduction.'
        );
      }

      if (
        (req.body.rbacRoleId !== undefined || req.body.isActive !== undefined || req.body.staffMemberId !== undefined) &&
        !req.user!.isSuperAdmin &&
        !req.user!.effectivePermissions.includes('access.manage_users')
      ) {
        throw new AppError(403, 'FORBIDDEN_PERMISSION', 'Missing access.manage_users permission.');
      }

      if (
        (req.body.allowPermissions !== undefined || req.body.denyPermissions !== undefined) &&
        !req.user!.isSuperAdmin &&
        !req.user!.effectivePermissions.includes('access.assign_overrides')
      ) {
        throw new AppError(403, 'FORBIDDEN_PERMISSION', 'Missing access.assign_overrides permission.');
      }

      let nextRoleSlug = target.role;
      if (req.body.rbacRoleId) {
        const nextRole = await prisma.role.findUnique({ where: { id: req.body.rbacRoleId } });
        if (!nextRole) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found.');
        if ((nextRole.isSuperAdmin || nextRole.slug === 'owner') && !req.user!.isSuperAdmin) {
          throw new AppError(403, 'OWNER_ONLY', 'Only the Owner can promote an account to Owner (Super Admin).');
        }
        if (!nextRole.isSuperAdmin) {
          assertNoPrivilegeEscalation(req.user!, JSON.parse(nextRole.permissionsJson || '[]') as string[]);
        }
        nextRoleSlug = nextRole.isSuperAdmin ? 'owner' : 'staff';
      }

      const cleanAllow = req.body.allowPermissions ? sanitizePermissions(req.body.allowPermissions) : undefined;
      const cleanDeny = req.body.denyPermissions ? sanitizePermissions(req.body.denyPermissions) : undefined;
      if (cleanAllow) {
        assertNoPrivilegeEscalation(req.user!, cleanAllow);
      }

      const updated = await prisma.user.update({
        where: { id: target.id },
        data: {
          ...(req.body.rbacRoleId !== undefined ? { rbacRoleId: req.body.rbacRoleId, role: nextRoleSlug } : {}),
          ...(req.body.isActive !== undefined ? { isActive: req.body.isActive } : {}),
          ...(req.body.staffMemberId !== undefined ? { staffMemberId: req.body.staffMemberId } : {}),
          ...(cleanAllow !== undefined ? { allowPermissionsJson: JSON.stringify(cleanAllow) } : {}),
          ...(cleanDeny !== undefined ? { denyPermissionsJson: JSON.stringify(cleanDeny) } : {}),
        },
      });

      if (req.body.isActive === false) {
        await prisma.refreshToken.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await recordRbacAudit(req.user!, 'RBAC_UPDATE_ACCESS_USER', 'User', target.id, {
        targetName: target.name,
        changes: req.body,
      });

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/users/:id/preview', requirePermission('access.view_users'), async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { id: String(req.params.id) },
      include: { rbacRole: true },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    const rolePerms = target.rbacRole ? (JSON.parse(target.rbacRole.permissionsJson || '[]') as string[]) : [];
    const allow = JSON.parse(target.allowPermissionsJson || '[]') as string[];
    const deny = JSON.parse(target.denyPermissionsJson || '[]') as string[];
    const isSuper = target.role === 'owner' || Boolean(target.rbacRole?.isSuperAdmin);
    const effective = resolveEffectivePermissions({
      isSuperAdmin: isSuper,
      roleSlug: target.rbacRole?.slug || target.role,
      rolePermissions: rolePerms,
      allowPermissions: allow,
      denyPermissions: deny,
    });

    res.json({
      userId: target.id,
      name: target.name,
      roleName: target.rbacRole?.name || target.role,
      isSuperAdmin: isSuper,
      rolePermissions: rolePerms,
      allowPermissions: allow,
      denyPermissions: deny,
      effectivePermissions: effective,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', requirePermission('access.view_access_logs'), async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
