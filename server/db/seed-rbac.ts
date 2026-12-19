import { prisma } from './prisma.ts';
import { STARTER_ROLES, ALL_PERMISSION_KEYS } from '../../shared/permissions.ts';
import { hashPassword } from '../utils/password.ts';

export async function seedRbacRoles() {
  const roleBySlug = new Map<string, string>();

  for (const starter of STARTER_ROLES) {
    const existing = await prisma.role.findUnique({ where: { slug: starter.slug } });
    if (!existing) {
      const created = await prisma.role.create({
        data: {
          name: starter.name,
          slug: starter.slug,
          description: starter.description,
          isSystem: starter.isSystem,
          isSuperAdmin: starter.isSuperAdmin,
          permissionsJson: JSON.stringify(starter.permissions),
        },
      });
      roleBySlug.set(starter.slug, created.id);
    } else {
      // Keep Owner Super Admin protected with full permissions
      if (starter.isSuperAdmin) {
        await prisma.role.update({
          where: { id: existing.id },
          data: {
            isSystem: true,
            isSuperAdmin: true,
            permissionsJson: JSON.stringify(ALL_PERMISSION_KEYS),
          },
        });
      }
      roleBySlug.set(starter.slug, existing.id);
    }
  }

  // Link existing owner & staff users who don't have an rbacRoleId yet
  const ownerRoleId = roleBySlug.get('owner');
  const managerRoleId = roleBySlug.get('store-manager');

  if (ownerRoleId) {
    await prisma.user.updateMany({
      where: { role: 'owner', rbacRoleId: null },
      data: { rbacRoleId: ownerRoleId },
    });
  }
  if (managerRoleId) {
    await prisma.user.updateMany({
      where: { role: 'staff', rbacRoleId: null },
      data: { rbacRoleId: managerRoleId },
    });
  }

  // Ensure seeded Owner & Staff accounts have initial scrypt password hashes if not yet set
  const ownerUser = await prisma.user.findUnique({ where: { email: 'owner@eloura.in' } });
  if (ownerUser && !ownerUser.passwordHash) {
    await prisma.user.update({
      where: { id: ownerUser.id },
      data: { passwordHash: hashPassword(process.env.INITIAL_OWNER_PASSWORD || 'Owner@Eloura2026!') },
    });
  }
  const staffUser = await prisma.user.findUnique({ where: { email: 'staff@eloura.in' } });
  if (staffUser && !staffUser.passwordHash) {
    await prisma.user.update({
      where: { id: staffUser.id },
      data: { passwordHash: hashPassword(process.env.INITIAL_STAFF_PASSWORD || 'Staff@Eloura2026!') },
    });
  }
}
