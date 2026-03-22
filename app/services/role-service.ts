import { supabase } from '../config/supabase';
import type { GlobalRole, OrgRole, OrgMembership, UserRoleSet } from '~/types/org-types';

// Type definitions for role system
export type Role = 'admin' | 'moderator' | 'producer' | 'performer';

export type { GlobalRole, OrgRole, OrgMembership, UserRoleSet };

export interface UserRole {
  id: string;
  userId: string;
  role: Role;
  assignedBy?: string;
  assignedAt: Date;
  isActive: boolean;
  notes?: string;
}

export interface UserWithRole {
  id: string;
  email: string;
  fullName?: string;
  role: Role;
  lastLoginAt?: Date;
  createdAt: Date;
}

export interface Permission {
  resource: string;
  action: string;
  scope?: string;
}

export interface RoleAuditEntry {
  id: string;
  userId: string;
  oldRole?: Role;
  newRole: Role;
  changedBy: string;
  changedAt: Date;
  reason?: string;
  ipAddress?: string;
}

// Permission constants - defines what each role can do
export const PERMISSIONS = {
  USER_MANAGEMENT: { resource: 'users', action: 'manage' },
  SHOW_CREATE: { resource: 'shows', action: 'create' },
  SHOW_MANAGE_ALL: { resource: 'shows', action: 'manage', scope: 'all' },
  SHOW_MANAGE_OWN: { resource: 'shows', action: 'manage', scope: 'own' },
  PERFORMER_PROFILES_VIEW: { resource: 'performer_profiles', action: 'view' },
  PERFORMER_PROFILES_MANAGE: { resource: 'performer_profiles', action: 'manage' },
  CALENDAR_VIEW_ALL: { resource: 'calendar', action: 'view', scope: 'all' },
  CALENDAR_MANAGE_OWN: { resource: 'calendar', action: 'manage', scope: 'own' },
  CONTACTS_MANAGE: { resource: 'contacts', action: 'manage' },
  NOTIFICATIONS_SEND: { resource: 'notifications', action: 'send' }
} as const;

// Role hierarchy for permission checking
const ROLE_HIERARCHY: Record<Role, number> = {
  'admin': 4,
  'moderator': 3,
  'producer': 2,
  'performer': 1
};

// Define what permissions each role has
const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    PERMISSIONS.USER_MANAGEMENT,
    PERMISSIONS.SHOW_MANAGE_ALL,
    PERMISSIONS.PERFORMER_PROFILES_MANAGE,
    PERMISSIONS.CALENDAR_VIEW_ALL,
    PERMISSIONS.CALENDAR_MANAGE_OWN,
    PERMISSIONS.CONTACTS_MANAGE,
    PERMISSIONS.NOTIFICATIONS_SEND
  ],
  moderator: [
    PERMISSIONS.SHOW_MANAGE_ALL,
    PERMISSIONS.PERFORMER_PROFILES_MANAGE,
    PERMISSIONS.CALENDAR_VIEW_ALL,
    PERMISSIONS.CALENDAR_MANAGE_OWN,
    PERMISSIONS.CONTACTS_MANAGE,
    PERMISSIONS.NOTIFICATIONS_SEND
  ],
  producer: [
    PERMISSIONS.SHOW_CREATE,
    PERMISSIONS.SHOW_MANAGE_OWN,
    PERMISSIONS.PERFORMER_PROFILES_VIEW,
    PERMISSIONS.CALENDAR_MANAGE_OWN,
    PERMISSIONS.CONTACTS_MANAGE
  ],
  performer: [
    PERMISSIONS.PERFORMER_PROFILES_VIEW,
    PERMISSIONS.CALENDAR_MANAGE_OWN,
    PERMISSIONS.CONTACTS_MANAGE
  ]
};

// In-memory cache for role permissions with TTL
interface CachedRole {
  role: Role;
  permissions: Permission[];
  cachedAt: number;
  expiresAt: number;
}

class RoleCache {
  private cache = new Map<string, CachedRole>();
  private TTL = 5 * 60 * 1000; // 5 minutes

  get(userId: string): CachedRole | null {
    const cached = this.cache.get(userId);
    if (!cached) return null;

    if (Date.now() > cached.expiresAt) {
      this.cache.delete(userId);
      return null;
    }

    return cached;
  }

  set(userId: string, role: Role, permissions: Permission[]) {
    this.cache.set(userId, {
      role,
      permissions,
      cachedAt: Date.now(),
      expiresAt: Date.now() + this.TTL
    });
  }

  invalidate(userId: string) {
    this.cache.delete(userId);
  }

  clear() {
    this.cache.clear();
  }
}

const roleCache = new RoleCache();

export class RoleService {
  private supabaseClient: any;

  constructor(supabaseClient: any = supabase) {
    this.supabaseClient = supabaseClient;
  }

  // Get current role for a user
  async getUserRole(userId?: string): Promise<Role> {
    const targetUserId = userId || (await this.getCurrentUserId());
    if (!targetUserId) {
      return 'producer'; // Default role
    }

    // Check cache first
    const cached = roleCache.get(targetUserId);
    if (cached) {
      return cached.role;
    }

    try {
      const { data, error } = await this.supabaseClient
        .from('user_roles')
        .select('role')
        .eq('user_id', targetUserId)
        .eq('is_active', true)
        .single();

      if (error) {
        console.error('Error fetching user role:', error);
        return 'producer'; // Default on error
      }

      const role = (data?.role as Role) || 'producer';
      const permissions = ROLE_PERMISSIONS[role] || [];
      roleCache.set(targetUserId, role, permissions);

      return role;
    } catch (err) {
      console.error('Error in getUserRole:', err);
      return 'producer';
    }
  }

  // Assign role to user (admin only)
  async assignRole(userId: string, role: Role, notes?: string): Promise<{ data: UserRole | null; error: any }> {
    const currentUserId = await this.getCurrentUserId();
    if (!currentUserId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    // Check if current user has permission to assign roles
    const hasPermission = await this.hasPermission(PERMISSIONS.USER_MANAGEMENT);
    if (!hasPermission) {
      return { data: null, error: { message: 'Permission denied: Only admins can assign roles' } };
    }

    // Prevent self-demotion for admins
    if (userId === currentUserId) {
      const currentRole = await this.getUserRole();
      if (currentRole === 'admin' && role !== 'admin') {
        return { data: null, error: { message: 'Cannot demote yourself from admin role' } };
      }
    }

    try {
      // First, deactivate any existing roles
      await this.supabaseClient
        .from('user_roles')
        .update({ is_active: false })
        .eq('user_id', userId);

      // Then assign new role
      const { data, error } = await this.supabaseClient
        .from('user_roles')
        .insert({
          user_id: userId,
          role: role,
          assigned_by: currentUserId,
          notes: notes,
          is_active: true
        })
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      // Invalidate cache for this user
      roleCache.invalidate(userId);

      const userRole: UserRole = {
        id: data.id,
        userId: data.user_id,
        role: data.role as Role,
        assignedBy: data.assigned_by,
        assignedAt: new Date(data.assigned_at),
        isActive: data.is_active,
        notes: data.notes
      };

      return { data: userRole, error: null };
    } catch (err) {
      return { data: null, error: err };
    }
  }

  // Check if current user has specific permission
  async hasPermission(permission: Permission, userId?: string): Promise<boolean> {
    const targetUserId = userId || (await this.getCurrentUserId());
    if (!targetUserId) return false;

    // Check cache first
    const cached = roleCache.get(targetUserId);
    if (cached) {
      return this.checkPermissionInList(permission, cached.permissions);
    }

    // Get role and check permission
    const role = await this.getUserRole(targetUserId);
    const permissions = ROLE_PERMISSIONS[role] || [];
    
    // Cache the result
    roleCache.set(targetUserId, role, permissions);
    
    return this.checkPermissionInList(permission, permissions);
  }

  // Check if user can access specific show
  async canAccessShow(showId: string, userId?: string): Promise<boolean> {
    const targetUserId = userId || (await this.getCurrentUserId());
    if (!targetUserId) return false;

    // Admins and moderators can access all shows
    const role = await this.getUserRole(targetUserId);
    if (role === 'admin' || role === 'moderator') {
      return true;
    }

    // Check if user owns the show
    try {
      const { data, error } = await this.supabaseClient
        .from('shows')
        .select('user_id')
        .eq('id', showId)
        .single();

      if (error || !data) return false;
      return data.user_id === targetUserId;
    } catch {
      return false;
    }
  }

  // Check if current user can manage target user
  async canManageUser(targetUserId: string): Promise<boolean> {
    const currentUserId = await this.getCurrentUserId();
    if (!currentUserId) return false;

    // Can't manage yourself (for role changes)
    if (currentUserId === targetUserId) return false;

    // Only admins can manage other users
    return await this.hasPermission(PERMISSIONS.USER_MANAGEMENT);
  }

  // Get users by role (with permission filtering)
  async getUsersByRole(role?: Role): Promise<{ data: UserWithRole[]; error: any }> {
    const hasPermission = await this.hasPermission(PERMISSIONS.USER_MANAGEMENT);
    if (!hasPermission) {
      return { data: [], error: { message: 'Permission denied' } };
    }

    try {
      let query = supabase
        .from('user_roles')
        .select(`
          user_id,
          role,
          assigned_at,
          auth.users!inner(email, created_at)
        `)
        .eq('is_active', true);

      if (role) {
        query = query.eq('role', role);
      }

      const { data, error } = await query;

      if (error) return { data: [], error };

      const users: UserWithRole[] = data.map((item: any) => ({
        id: item.user_id,
        email: item.auth.users.email,
        role: item.role as Role,
        createdAt: new Date(item.auth.users.created_at)
      }));

      return { data: users, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Get role change history (admin only)
  async getRoleHistory(userId: string): Promise<{ data: RoleAuditEntry[]; error: any }> {
    const hasPermission = await this.hasPermission(PERMISSIONS.USER_MANAGEMENT);
    if (!hasPermission) {
      return { data: [], error: { message: 'Permission denied' } };
    }

    try {
      const { data, error } = await this.supabaseClient
        .from('role_audit_log')
        .select('*')
        .eq('user_id', userId)
        .order('changed_at', { ascending: false });

      if (error) return { data: [], error };

      const auditEntries: RoleAuditEntry[] = data.map((entry: any) => ({
        id: entry.id,
        userId: entry.user_id,
        oldRole: entry.old_role as Role | undefined,
        newRole: entry.new_role as Role,
        changedBy: entry.changed_by,
        changedAt: new Date(entry.changed_at),
        reason: entry.reason,
        ipAddress: entry.ip_address
      }));

      return { data: auditEntries, error: null };
    } catch (err) {
      return { data: [], error: err };
    }
  }

  // Check if role has higher or equal permissions than required role
  hasRoleOrHigher(userRole: Role, requiredRole: Role): boolean {
    return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
  }

  // Private helper methods
  private async getCurrentUserId(): Promise<string | null> {
    try {
      const { data: { user } } = await this.supabaseClient.auth.getUser();
      return user?.id || null;
    } catch {
      return null;
    }
  }

  private checkPermissionInList(permission: Permission, permissions: Permission[]): boolean {
    return permissions.some(p => 
      p.resource === permission.resource && 
      p.action === permission.action && 
      (!permission.scope || p.scope === permission.scope || p.scope === 'all')
    );
  }

  // --- Multi-role support (006-org-producer-roles) ---

  // Get complete role set for a user (global roles + org memberships)
  async getUserRoles(userId?: string): Promise<UserRoleSet> {
    const targetUserId = userId || (await this.getCurrentUserId());
    if (!targetUserId) {
      return { globalRoles: [], orgMemberships: [], isProducer: false, isPerformer: false, isAdmin: false, isModerator: false };
    }

    try {
      // Fetch global roles
      const { data: globalData } = await this.supabaseClient
        .from('user_roles')
        .select('role')
        .eq('user_id', targetUserId)
        .eq('is_active', true);

      const globalRoles: GlobalRole[] = (globalData || [])
        .map((r: any) => r.role as string)
        .filter((r: string): r is GlobalRole => ['admin', 'moderator', 'performer'].includes(r));

      // Fetch org memberships
      const { data: orgData } = await this.supabaseClient
        .from('organization_members')
        .select('org_id, role, organizations(name)')
        .eq('user_id', targetUserId)
        .eq('is_active', true);

      const orgMemberships: OrgMembership[] = (orgData || []).map((m: any) => ({
        orgId: m.org_id,
        orgName: m.organizations?.name || '',
        role: m.role as OrgRole,
      }));

      return {
        globalRoles,
        orgMemberships,
        isProducer: orgMemberships.length > 0,
        isPerformer: globalRoles.includes('performer'),
        isAdmin: globalRoles.includes('admin'),
        isModerator: globalRoles.includes('moderator'),
      };
    } catch (err) {
      console.error('Error in getUserRoles:', err);
      return { globalRoles: [], orgMemberships: [], isProducer: false, isPerformer: false, isAdmin: false, isModerator: false };
    }
  }

  // Check if user has a specific role in a specific organization
  async hasOrgRole(orgId: string, role: OrgRole, userId?: string): Promise<boolean> {
    const targetUserId = userId || (await this.getCurrentUserId());
    if (!targetUserId) return false;

    try {
      const { data, error } = await this.supabaseClient
        .from('organization_members')
        .select('role')
        .eq('user_id', targetUserId)
        .eq('org_id', orgId)
        .eq('is_active', true)
        .single();

      if (error || !data) return false;
      return data.role === role;
    } catch {
      return false;
    }
  }

  // Check if user is a member of an organization (any role)
  async isOrgMember(orgId: string, userId?: string): Promise<boolean> {
    const targetUserId = userId || (await this.getCurrentUserId());
    if (!targetUserId) return false;

    try {
      const { data, error } = await this.supabaseClient
        .from('organization_members')
        .select('id')
        .eq('user_id', targetUserId)
        .eq('org_id', orgId)
        .eq('is_active', true)
        .single();

      return !error && !!data;
    } catch {
      return false;
    }
  }

  // Check if user is producer-admin of an organization
  async isOrgAdmin(orgId: string, userId?: string): Promise<boolean> {
    return this.hasOrgRole(orgId, 'producer-admin', userId);
  }

  // Clear cache (useful for testing or when needed)
  clearCache(): void {
    roleCache.clear();
  }

  // Subscribe to role changes for real-time updates
  subscribeToRoleChanges(userId: string, callback: (newRole: Role) => void) {
    return this.supabaseClient
      .channel('role_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_roles',
          filter: `user_id=eq.${userId}`
        },
        (payload: any) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            if (payload.new.is_active) {
              const newRole = payload.new.role as Role;
              roleCache.invalidate(userId);
              callback(newRole);
            }
          }
        }
      )
      .subscribe();
  }


}

// Export singleton instance
export const roleService = new RoleService();