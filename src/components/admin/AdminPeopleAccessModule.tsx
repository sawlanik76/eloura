import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_MODULES,
  SENSITIVE_PERMISSION_KEYS,
  resolveEffectivePermissions,
} from '../../../shared/permissions';

interface RbacRole {
  id: string;
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  userCount: number;
}

interface RbacAccessUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  rbacRoleId: string | null;
  rbacRole: { id: string; name: string; slug: string; isSuperAdmin: boolean } | null;
  staffMemberId: string | null;
  staffMember: {
    id: string;
    employeeCode: string;
    name: string;
    roleTitle: string;
    hub: string;
    status: string;
  } | null;
  allowPermissions: string[];
  denyPermissions: string[];
  effectivePermissions: string[];
  activeSessionsCount: number;
}

interface UnlinkedStaff {
  id: string;
  employeeCode: string;
  name: string;
  roleTitle: string;
  hub: string;
  phone: string;
  status: string;
}

interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: string;
  createdAt: string;
}

export function AdminPeopleAccessModule() {
  const { user: currentUser, notify, refreshUser } = useStore();
  const perms = currentUser?.effectivePermissions || [];
  const isSuper = Boolean(currentUser?.isSuperAdmin);
  const canManageUsers = isSuper || perms.includes('access.manage_users');
  const canManageRoles = isSuper || perms.includes('access.manage_roles');
  const canAssignOverrides = isSuper || perms.includes('access.assign_overrides');
  const canViewLogs = isSuper || perms.includes('access.view_access_logs');

  const [subTab, setSubTab] = useState<'users' | 'roles' | 'logs'>('users');
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<RbacRole[]>([]);
  const [users, setUsers] = useState<RbacAccessUser[]>([]);
  const [unlinkedStaff, setUnlinkedStaff] = useState<UnlinkedStaff[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);

  // Users tab state
  const [userSearch, setUserSearch] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [addUserForm, setAddUserForm] = useState({
    staffMemberId: '',
    name: '',
    email: '',
    phone: '',
    rbacRoleId: '',
  });
  const [editingUser, setEditingUser] = useState<RbacAccessUser | null>(null);
  const [draftUserRoleId, setDraftUserRoleId] = useState('');
  const [draftUserActive, setDraftUserActive] = useState(true);
  const [draftAllow, setDraftAllow] = useState<string[]>([]);
  const [draftDeny, setDraftDeny] = useState<string[]>([]);
  const [overrideSearch, setOverrideSearch] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  // Roles matrix state
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftRoleName, setDraftRoleName] = useState('');
  const [draftRoleDesc, setDraftRoleDesc] = useState('');
  const [draftRolePerms, setDraftRolePerms] = useState<string[]>([]);
  const [permSearch, setPermSearch] = useState('');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PERMISSION_MODULES.map((m) => [m.id, true]))
  );
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({ name: '', description: '' });
  const [confirmSensitiveOpen, setConfirmSensitiveOpen] = useState(false);
  const [savingRole, setSavingRole] = useState(false);

  // Logs filter
  const [logSearch, setLogSearch] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, usersRes] = await Promise.all([
        apiRequest<{ roles: RbacRole[] }>('/admin/rbac/roles'),
        apiRequest<{ users: RbacAccessUser[]; unlinkedStaff: UnlinkedStaff[] }>('/admin/rbac/users'),
      ]);
      setRoles(rolesRes.roles);
      setUsers(usersRes.users);
      setUnlinkedStaff(usersRes.unlinkedStaff);

      if (!selectedRoleId && rolesRes.roles.length > 0) {
        const firstEditable = rolesRes.roles.find((r) => !r.isSuperAdmin) || rolesRes.roles[0];
        setSelectedRoleId(firstEditable.id);
        setDraftRoleName(firstEditable.name);
        setDraftRoleDesc(firstEditable.description);
        setDraftRolePerms(firstEditable.permissions);
      }

      if (canViewLogs) {
        const logRes = await apiRequest<{ logs: AuditLogEntry[] }>('/admin/rbac/audit-logs');
        setLogs(logRes.logs);
      }
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to load People & Access data.');
    } finally {
      setLoading(false);
    }
  }, [canViewLogs, notify, selectedRoleId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId) || null;

  const selectRole = (r: RbacRole) => {
    setSelectedRoleId(r.id);
    setDraftRoleName(r.name);
    setDraftRoleDesc(r.description);
    setDraftRolePerms(r.permissions);
  };

  const roleHasUnsavedChanges = useMemo(() => {
    if (!selectedRole || selectedRole.isSuperAdmin) return false;
    if (draftRoleName !== selectedRole.name || draftRoleDesc !== selectedRole.description) return true;
    const orig = [...selectedRole.permissions].sort().join(',');
    const cur = [...draftRolePerms].sort().join(',');
    return orig !== cur;
  }, [selectedRole, draftRoleName, draftRoleDesc, draftRolePerms]);

  const newlyAddedSensitivePerms = useMemo(() => {
    if (!selectedRole) return [];
    const origSet = new Set(selectedRole.permissions);
    return draftRolePerms.filter((k) => !origSet.has(k) && SENSITIVE_PERMISSION_KEYS.has(k));
  }, [selectedRole, draftRolePerms]);

  const handleSaveRole = async (skipConfirm = false) => {
    if (!selectedRole || selectedRole.isSuperAdmin) return;
    if (!skipConfirm && newlyAddedSensitivePerms.length > 0) {
      setConfirmSensitiveOpen(true);
      return;
    }
    setSavingRole(true);
    try {
      await apiRequest(`/admin/rbac/roles/${selectedRole.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: selectedRole.isSystem ? undefined : draftRoleName,
          description: draftRoleDesc,
          permissions: draftRolePerms,
        }),
      });
      setConfirmSensitiveOpen(false);
      notify('success', `Saved permissions for "${selectedRole.name}".`);
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to save role.');
    } finally {
      setSavingRole(false);
    }
  };

  const handleCreateRole = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRole(true);
    try {
      const res = await apiRequest<{ role: RbacRole }>('/admin/rbac/roles', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoleForm.name,
          description: newRoleForm.description,
          permissions: ['dashboard.view'],
        }),
      });
      setShowCreateRole(false);
      setNewRoleForm({ name: '', description: '' });
      notify('success', `Role "${res.role.name}" created.`);
      await loadAll();
      selectRole(res.role);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to create role.');
    } finally {
      setSavingRole(false);
    }
  };

  const handleDuplicateRole = async (role: RbacRole) => {
    setSavingRole(true);
    try {
      const res = await apiRequest<{ role: RbacRole }>(`/admin/rbac/roles/${role.id}/duplicate`, {
        method: 'POST',
      });
      notify('success', `Duplicated "${role.name}" → "${res.role.name}".`);
      await loadAll();
      selectRole(res.role);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to duplicate role.');
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (role: RbacRole) => {
    if (!window.confirm(`Delete custom role "${role.name}"?`)) return;
    setSavingRole(true);
    try {
      await apiRequest(`/admin/rbac/roles/${role.id}`, { method: 'DELETE' });
      notify('info', `Deleted role "${role.name}".`);
      setSelectedRoleId('');
      await loadAll();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to delete role.');
    } finally {
      setSavingRole(false);
    }
  };

  const openEditUser = (u: RbacAccessUser) => {
    setEditingUser(u);
    setDraftUserRoleId(u.rbacRoleId || '');
    setDraftUserActive(u.isActive);
    setDraftAllow(u.allowPermissions);
    setDraftDeny(u.denyPermissions);
    setOverrideSearch('');
  };

  const editingUserPreviewPermissions = useMemo(() => {
    if (!editingUser) return [];
    const roleObj = roles.find((r) => r.id === draftUserRoleId);
    return resolveEffectivePermissions({
      isSuperAdmin: editingUser.isSuperAdmin || Boolean(roleObj?.isSuperAdmin),
      roleSlug: roleObj?.slug || editingUser.role,
      rolePermissions: roleObj?.permissions || [],
      allowPermissions: draftAllow,
      denyPermissions: draftDeny,
    });
  }, [editingUser, roles, draftUserRoleId, draftAllow, draftDeny]);

  const handleSaveUserAccess = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingUser(true);
    try {
      await apiRequest(`/admin/rbac/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(canManageUsers ? { rbacRoleId: draftUserRoleId, isActive: draftUserActive } : {}),
          ...(canAssignOverrides ? { allowPermissions: draftAllow, denyPermissions: draftDeny } : {}),
        }),
      });
      notify('success', `Updated access & permissions for ${editingUser.name}.`);
      setEditingUser(null);
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to update access.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleCreateAccessUser = async (e: FormEvent) => {
    e.preventDefault();
    setSavingUser(true);
    try {
      await apiRequest('/admin/rbac/users', {
        method: 'POST',
        body: JSON.stringify({
          ...(addUserForm.staffMemberId ? { staffMemberId: addUserForm.staffMemberId } : {}),
          ...(addUserForm.name.trim() ? { name: addUserForm.name.trim() } : {}),
          ...(addUserForm.email.trim() ? { email: addUserForm.email.trim() } : {}),
          ...(addUserForm.phone.trim() ? { phone: addUserForm.phone.trim() } : {}),
          rbacRoleId: addUserForm.rbacRoleId,
        }),
      });
      notify('success', 'Staff access profile created & linked.');
      setShowAddUser(false);
      setAddUserForm({ staffMemberId: '', name: '', email: '', phone: '', rbacRoleId: '' });
      await loadAll();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to create access profile.');
    } finally {
      setSavingUser(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      (u.rbacRole?.name || '').toLowerCase().includes(q) ||
      (u.staffMember?.employeeCode || '').toLowerCase().includes(q)
    );
  });

  const filteredModulesForMatrix = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    if (!q) return PERMISSION_MODULES;
    return PERMISSION_MODULES.map((m) => ({
      ...m,
      permissions: m.permissions.filter(
        (p) =>
          p.label.toLowerCase().includes(q) ||
          p.key.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          m.label.toLowerCase().includes(q)
      ),
    })).filter((m) => m.permissions.length > 0);
  }, [permSearch]);

  const filteredLogs = logs.filter((l) => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.actorEmail.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.detailsJson.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="p-6 text-sm text-on-surface-variant">Loading People &amp; Access RBAC console...</div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-navigation inside People & Access */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-4 rounded-md border border-outline-variant">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'users' as const, label: `Users (${users.length})`, icon: 'group' },
            { id: 'roles' as const, label: `Roles & Permissions (${roles.length})`, icon: 'admin_panel_settings' },
            ...(canViewLogs
              ? [{ id: 'logs' as const, label: `Access Activity (${logs.length})`, icon: 'history' }]
              : []),
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-[13px] font-semibold cursor-pointer transition ${
                subTab === t.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-warm text-on-surface border border-outline-variant hover:border-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>
        {subTab === 'users' && canManageUsers && (
          <button
            type="button"
            onClick={() => {
              setAddUserForm({
                staffMemberId: unlinkedStaff[0]?.id || '',
                name: unlinkedStaff[0]?.name || '',
                email: '',
                phone: unlinkedStaff[0]?.phone || '',
                rbacRoleId: roles.find((r) => !r.isSuperAdmin)?.id || '',
              });
              setShowAddUser(true);
            }}
            className="min-h-[40px] px-4 rounded-md bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person_add</span>
            Grant / Link Staff Access
          </button>
        )}
      </div>

      {/* 1. USERS TAB */}
      {subTab === 'users' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-on-surface-variant">
              Staff access profiles link directly to <strong>HRMS &amp; Staff</strong> records — zero duplicate employee data.
            </p>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search user, role, or EMP code..."
              className="min-h-[40px] w-full sm:w-72 px-3 rounded-md bg-surface border border-outline-variant text-[13px]"
            />
          </div>

          <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3 px-4">Access User</th>
                  <th className="py-3 px-3">Linked HRMS Employee</th>
                  <th className="py-3 px-3">Assigned Role</th>
                  <th className="py-3 px-3">Effective Privileges</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-warm/50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-on-surface">{u.name}</div>
                      <div className="text-[12px] text-on-surface-variant">
                        {u.email || '—'} {u.phone ? `• ${u.phone}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {u.staffMember ? (
                        <div>
                          <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-secondary text-on-secondary font-semibold">
                            {u.staffMember.employeeCode}
                          </span>
                          <div className="text-[11px] text-on-surface-variant mt-0.5">
                            {u.staffMember.roleTitle} • {u.staffMember.hub}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-on-surface-variant italic">Not linked to HRMS</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          u.isSuperAdmin
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-warm text-on-surface border border-outline-variant'
                        }`}
                      >
                        {u.rbacRole?.name || (u.isSuperAdmin ? 'Owner (Super Admin)' : u.role)}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold tabular-nums text-on-surface">
                        {u.effectivePermissions.length} / {ALL_PERMISSION_KEYS.length} permissions
                      </div>
                      {(u.allowPermissions.length > 0 || u.denyPermissions.length > 0) && (
                        <div className="text-[11px] text-primary mt-0.5">
                          +{u.allowPermissions.length} allow / -{u.denyPermissions.length} deny overrides
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          u.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {u.isSuperAdmin ? (
                        <span className="text-[11px] font-semibold text-primary inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">verified_user</span>
                          Protected Super Admin
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="px-3 py-1.5 rounded border border-outline-variant bg-surface-warm text-[12px] font-semibold hover:border-primary cursor-pointer"
                        >
                          Manage Access &amp; Preview
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ROLES & PERMISSIONS MATRIX TAB */}
      {subTab === 'roles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Roles List */}
          <div className="lg:col-span-4 bg-surface rounded-md border border-outline-variant p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-[18px] font-semibold">Roles</h3>
              {canManageRoles && (
                <button
                  type="button"
                  onClick={() => setShowCreateRole(true)}
                  className="px-3 py-1.5 rounded bg-primary text-on-primary text-[12px] font-semibold cursor-pointer"
                >
                  + New Role
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectRole(r)}
                  className={`text-left p-3 rounded-md border transition cursor-pointer ${
                    selectedRoleId === r.id
                      ? 'border-primary bg-primary/5'
                      : 'border-outline-variant bg-surface-warm/60 hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[13px] text-on-surface">{r.name}</span>
                    {r.isSuperAdmin ? (
                      <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-semibold">
                        Protected
                      </span>
                    ) : r.isSystem ? (
                      <span className="px-2 py-0.5 rounded-full bg-secondary text-on-secondary text-[10px] font-semibold">
                        Starter
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-outline-variant text-[10px] font-semibold">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-on-surface-variant mt-1 line-clamp-2">{r.description}</div>
                  <div className="text-[11px] text-primary font-semibold mt-1.5 tabular-nums">
                    {r.permissions.length} permissions • {r.userCount} user(s)
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Permission Matrix */}
          <div className="lg:col-span-8 bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-4">
            {selectedRole ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-4">
                  <div className="flex-1 min-w-[220px]">
                    <div className="flex items-center gap-2">
                      <h3 className="font-headline text-[22px] font-semibold text-on-surface">
                        {selectedRole.name}
                      </h3>
                      {roleHasUnsavedChanges && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-semibold">
                          Unsaved Changes
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] text-on-surface-variant mt-1">{selectedRole.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canManageRoles && (
                      <button
                        type="button"
                        disabled={savingRole}
                        onClick={() => void handleDuplicateRole(selectedRole)}
                        className="px-3 py-2 rounded border border-outline-variant text-[12px] font-semibold hover:bg-surface-warm cursor-pointer"
                      >
                        Duplicate Role
                      </button>
                    )}
                    {canManageRoles && !selectedRole.isSystem && !selectedRole.isSuperAdmin && (
                      <button
                        type="button"
                        disabled={savingRole || selectedRole.userCount > 0}
                        onClick={() => void handleDeleteRole(selectedRole)}
                        className="px-3 py-2 rounded bg-red-50 text-red-700 border border-red-200 text-[12px] font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {selectedRole.isSuperAdmin && (
                  <div className="p-3.5 rounded-md bg-primary/10 border border-primary/30 text-[13px] text-on-surface flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-primary">shield_lock</span>
                    <span>
                      <strong>Owner (Super Admin)</strong> is permanently protected with all{' '}
                      {ALL_PERMISSION_KEYS.length} permissions and cannot be reduced, suspended, or deleted.
                    </span>
                  </div>
                )}

                {/* Search + Global Select All / Deselect All */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="search"
                    value={permSearch}
                    onChange={(e) => setPermSearch(e.target.value)}
                    placeholder="Search permissions (e.g. refund, salary, barcode, csv)..."
                    className="min-h-[40px] flex-1 min-w-[220px] px-3 rounded-md bg-surface-warm border border-outline-variant text-[13px]"
                  />
                  {canManageRoles && !selectedRole.isSuperAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDraftRolePerms([...ALL_PERMISSION_KEYS])}
                        className="px-3 py-1.5 rounded border border-outline-variant text-[12px] font-semibold hover:bg-surface-warm cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftRolePerms([])}
                        className="px-3 py-1.5 rounded border border-outline-variant text-[12px] font-semibold hover:bg-surface-warm cursor-pointer"
                      >
                        Deselect All
                      </button>
                    </div>
                  )}
                </div>

                {/* Module-wise Expandable Sections */}
                <div className="flex flex-col gap-3">
                  {filteredModulesForMatrix.map((mod) => {
                    const isOpen = Boolean(expandedModules[mod.id]);
                    const modKeys = mod.permissions.map((p) => p.key);
                    const grantedCount = modKeys.filter((k) => draftRolePerms.includes(k)).length;
                    const allModChecked = grantedCount === modKeys.length;
                    return (
                      <div key={mod.id} className="border border-outline-variant rounded-md overflow-hidden">
                        <div className="bg-surface-warm px-4 py-3 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))
                            }
                            className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px] text-primary">{mod.icon}</span>
                            <div>
                              <div className="font-semibold text-[13px] text-on-surface">{mod.label}</div>
                              <div className="text-[11px] text-on-surface-variant">{mod.description}</div>
                            </div>
                          </button>
                          <div className="flex items-center gap-3">
                            <span className="text-[11px] font-mono font-semibold text-primary">
                              {grantedCount}/{modKeys.length}
                            </span>
                            {canManageRoles && !selectedRole.isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (allModChecked) {
                                    setDraftRolePerms((prev) => prev.filter((k) => !modKeys.includes(k)));
                                  } else {
                                    setDraftRolePerms((prev) => Array.from(new Set([...prev, ...modKeys])));
                                  }
                                }}
                                className="text-[11px] font-semibold text-primary underline cursor-pointer"
                              >
                                {allModChecked ? 'Clear' : 'Select All'}
                              </button>
                            )}
                          </div>
                        </div>

                        {isOpen && (
                          <div className="divide-y divide-outline-variant bg-surface">
                            {mod.permissions.map((perm) => {
                              const checked = draftRolePerms.includes(perm.key);
                              const disabled = !canManageRoles || selectedRole.isSuperAdmin;
                              return (
                                <label
                                  key={perm.key}
                                  className={`flex items-start gap-3 px-4 py-2.5 text-[13px] ${
                                    disabled ? 'opacity-80' : 'cursor-pointer hover:bg-surface-warm/40'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={disabled}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setDraftRolePerms((prev) => [...prev, perm.key]);
                                      } else {
                                        setDraftRolePerms((prev) => prev.filter((k) => k !== perm.key));
                                      }
                                    }}
                                    className="mt-1 accent-primary w-4 h-4"
                                  />
                                  <div className="flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-semibold text-on-surface">{perm.label}</span>
                                      <code className="text-[10px] px-1.5 py-0.5 rounded bg-surface-warm text-on-surface-variant font-mono">
                                        {perm.key}
                                      </code>
                                      {perm.sensitive && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                                          Sensitive
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[12px] text-on-surface-variant">{perm.description}</div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Sticky Save Bar */}
                {roleHasUnsavedChanges && canManageRoles && (
                  <div className="sticky bottom-3 bg-charcoal text-on-charcoal px-4 py-3 rounded-md shadow-lg flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[13px] font-medium">
                      You have unsaved changes on <strong>{selectedRole.name}</strong> ({draftRolePerms.length} permissions selected).
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => selectRole(selectedRole)}
                        className="px-3.5 py-1.5 rounded border border-white/30 text-[12px] font-semibold cursor-pointer"
                      >
                        Discard
                      </button>
                      <button
                        type="button"
                        disabled={savingRole}
                        onClick={() => void handleSaveRole(false)}
                        className="px-4 py-1.5 rounded bg-primary text-on-primary text-[12px] font-semibold cursor-pointer"
                      >
                        {savingRole ? 'Saving...' : 'Save Role Permissions'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-sm text-on-surface-variant">Select a role to view or edit permissions.</div>
            )}
          </div>
        </div>
      )}

      {/* 3. ACCESS ACTIVITY / AUDIT LOGS TAB */}
      {subTab === 'logs' && canViewLogs && (
        <div className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-headline text-[20px] font-semibold">Access Activity &amp; Permission Audit Logs</h3>
            <input
              type="search"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Filter by actor, action, or details..."
              className="min-h-[38px] w-full sm:w-72 px-3 rounded border border-outline-variant text-xs"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12px]">
              <thead>
                <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase text-on-surface-variant">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Entity</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-3 whitespace-nowrap text-on-surface-variant">
                      {new Date(l.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 font-medium">{l.actorEmail}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-surface-warm border border-outline-variant font-mono text-[11px]">
                        {l.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">{l.entityType}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-on-surface-variant max-w-md truncate">
                      {l.detailsJson}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sensitive Permission Confirmation Modal */}
      {confirmSensitiveOpen && (
        <div className="fixed inset-0 z-50 bg-charcoal/55 flex items-center justify-center p-4">
          <div className="bg-surface rounded-lg border border-outline-variant max-w-md w-full p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center gap-2 text-amber-800">
              <span className="material-symbols-outlined">warning</span>
              <h3 className="font-headline text-[19px] font-semibold">Confirm Sensitive Permissions</h3>
            </div>
            <p className="text-[13px] text-on-surface-variant">
              You are granting <strong>{newlyAddedSensitivePerms.length}</strong> sensitive permission(s) to{' '}
              <strong>{selectedRole?.name}</strong>:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {newlyAddedSensitivePerms.map((k) => (
                <code key={k} className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-mono">
                  {k}
                </code>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSensitiveOpen(false)}
                className="px-4 py-2 rounded border border-outline-variant text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingRole}
                onClick={() => void handleSaveRole(true)}
                className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                Confirm &amp; Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Role Modal */}
      {showCreateRole && (
        <div className="fixed inset-0 z-50 bg-charcoal/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRole}
            className="bg-surface rounded-lg border border-outline-variant max-w-md w-full p-6 flex flex-col gap-4 shadow-2xl"
          >
            <h3 className="font-headline text-[20px] font-semibold">Create Custom Role</h3>
            <input
              required
              placeholder="Role Name (e.g. Boutique Lead)"
              value={newRoleForm.name}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, name: e.target.value })}
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <textarea
              rows={2}
              placeholder="Role description..."
              value={newRoleForm.description}
              onChange={(e) => setNewRoleForm({ ...newRoleForm, description: e.target.value })}
              className="px-3 py-2 rounded border border-outline-variant text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateRole(false)}
                className="px-4 py-2 rounded border border-outline-variant text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRole}
                className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                Create Role
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Grant / Link Staff Access Modal */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 bg-charcoal/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAccessUser}
            className="bg-surface rounded-lg border border-outline-variant max-w-md w-full p-6 flex flex-col gap-4 shadow-2xl"
          >
            <h3 className="font-headline text-[20px] font-semibold">Grant / Link Staff Access</h3>
            {unlinkedStaff.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-on-surface-variant">
                  Link Existing HRMS Employee (optional)
                </label>
                <select
                  value={addUserForm.staffMemberId}
                  onChange={(e) => {
                    const emp = unlinkedStaff.find((s) => s.id === e.target.value);
                    setAddUserForm((prev) => ({
                      ...prev,
                      staffMemberId: e.target.value,
                      name: emp ? emp.name : prev.name,
                      phone: emp ? emp.phone : prev.phone,
                    }));
                  }}
                  className="mt-1 w-full min-h-[40px] px-3 rounded border border-outline-variant bg-surface text-sm"
                >
                  <option value="">-- Standalone Access Profile --</option>
                  {unlinkedStaff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.employeeCode} • {s.name} ({s.roleTitle})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <input
              required
              placeholder="Full Name"
              value={addUserForm.name}
              onChange={(e) => setAddUserForm({ ...addUserForm, name: e.target.value })}
              className="min-h-[40px] px-3 rounded border border-outline-variant text-sm"
            />
            <input
              type="email"
              placeholder="Work Email (for OTP sign-in)"
              value={addUserForm.email}
              onChange={(e) => setAddUserForm({ ...addUserForm, email: e.target.value })}
              className="min-h-[40px] px-3 rounded border border-outline-variant text-sm"
            />
            <input
              placeholder="Mobile Phone"
              value={addUserForm.phone}
              onChange={(e) => setAddUserForm({ ...addUserForm, phone: e.target.value })}
              className="min-h-[40px] px-3 rounded border border-outline-variant text-sm"
            />
            <div>
              <label className="text-xs font-semibold text-on-surface-variant">Assign RBAC Role</label>
              <select
                required
                value={addUserForm.rbacRoleId}
                onChange={(e) => setAddUserForm({ ...addUserForm, rbacRoleId: e.target.value })}
                className="mt-1 w-full min-h-[40px] px-3 rounded border border-outline-variant bg-surface text-sm"
              >
                {roles
                  .filter((r) => isSuper || !r.isSuperAdmin)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.permissions.length} perms)
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddUser(false)}
                className="px-4 py-2 rounded border border-outline-variant text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                {savingUser ? 'Saving...' : 'Grant Access'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manage User Access, Individual Overrides & Effective Permission Preview Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-charcoal/55 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveUserAccess}
            className="bg-surface rounded-lg border border-outline-variant w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 flex flex-col gap-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-3">
              <div>
                <h3 className="font-headline text-[21px] font-semibold">
                  Access Profile &amp; Overrides: {editingUser.name}
                </h3>
                <p className="text-[12px] text-on-surface-variant">
                  Effective Permission Preview: <strong>{editingUserPreviewPermissions.length}</strong> of{' '}
                  {ALL_PERMISSION_KEYS.length} permissions active. Explicit <strong>Deny</strong> always overrides role &amp; allow grants.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-3 py-1.5 rounded border border-outline-variant text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-warm p-4 rounded-md border border-outline-variant">
              <div>
                <label className="text-xs font-semibold text-on-surface-variant">Assigned Role</label>
                <select
                  disabled={!canManageUsers}
                  value={draftUserRoleId}
                  onChange={(e) => setDraftUserRoleId(e.target.value)}
                  className="mt-1 w-full min-h-[40px] px-3 rounded border border-outline-variant bg-surface text-sm"
                >
                  {roles
                    .filter((r) => isSuper || !r.isSuperAdmin)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2.5 min-h-[40px] px-3 rounded border border-outline-variant bg-surface w-full text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canManageUsers}
                    checked={draftUserActive}
                    onChange={(e) => setDraftUserActive(e.target.checked)}
                    className="accent-primary w-4 h-4"
                  />
                  <span>Account Active (uncheck to suspend access)</span>
                </label>
              </div>
            </div>

            <input
              type="search"
              value={overrideSearch}
              onChange={(e) => setOverrideSearch(e.target.value)}
              placeholder="Search permissions to override or preview..."
              className="min-h-[38px] px-3 rounded border border-outline-variant text-xs"
            />

            <div className="max-h-[42vh] overflow-y-auto border border-outline-variant rounded-md divide-y divide-outline-variant">
              {PERMISSION_MODULES.map((mod) => {
                const q = overrideSearch.trim().toLowerCase();
                const modPerms = q
                  ? mod.permissions.filter(
                      (p) =>
                        p.label.toLowerCase().includes(q) ||
                        p.key.toLowerCase().includes(q) ||
                        mod.label.toLowerCase().includes(q)
                    )
                  : mod.permissions;
                if (modPerms.length === 0) return null;
                return (
                  <div key={mod.id} className="p-3 bg-surface">
                    <div className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">
                      {mod.label}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {modPerms.map((p) => {
                        const isAllow = draftAllow.includes(p.key);
                        const isDeny = draftDeny.includes(p.key);
                        const mode = isDeny ? 'deny' : isAllow ? 'allow' : 'inherit';
                        const isEffective = editingUserPreviewPermissions.includes(p.key);
                        return (
                          <div
                            key={p.key}
                            className="flex flex-wrap items-center justify-between gap-2 py-1 px-2 rounded bg-surface-warm/50 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full ${isEffective ? 'bg-emerald-600' : 'bg-outline/50'}`}
                                title={isEffective ? 'Effective: Allowed' : 'Effective: Denied'}
                              />
                              <span className="font-medium text-on-surface">{p.label}</span>
                              <code className="text-[10px] text-on-surface-variant font-mono">{p.key}</code>
                            </div>
                            <select
                              disabled={!canAssignOverrides}
                              value={mode}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraftAllow((prev) =>
                                  val === 'allow' ? Array.from(new Set([...prev, p.key])) : prev.filter((k) => k !== p.key)
                                );
                                setDraftDeny((prev) =>
                                  val === 'deny' ? Array.from(new Set([...prev, p.key])) : prev.filter((k) => k !== p.key)
                                );
                              }}
                              className={`px-2 py-1 rounded border text-[11px] font-semibold ${
                                mode === 'deny'
                                  ? 'bg-red-50 border-red-300 text-red-800'
                                  : mode === 'allow'
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                    : 'bg-surface border-outline-variant text-on-surface'
                              }`}
                            >
                              <option value="inherit">Inherit Role ({isEffective ? 'Allow' : 'Deny'})</option>
                              <option value="allow">Explicit Allow</option>
                              <option value="deny">Explicit Deny (Overrides)</option>
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded border border-outline-variant text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="px-5 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                {savingUser ? 'Saving...' : 'Save Access & Overrides'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
