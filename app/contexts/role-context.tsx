import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { roleService, type Role, type Permission, PERMISSIONS } from '~/services/role-service';
import type { OrgMembership } from '~/types/org-types';
import { useAuth } from './supabase-auth-context';

interface RoleContextType {
  // Role state
  role: Role;
  isLoading: boolean;
  
  // Multi-role: org memberships
  orgMemberships: OrgMembership[];
  
  // Permission checking
  hasPermission: (permission: Permission) => boolean;
  hasRole: (requiredRole: Role) => boolean;
  hasRoleOrHigher: (requiredRole: Role) => boolean;
  
  // Show access
  canAccessShow: (showId: string) => Promise<boolean>;
  canManageUser: (userId: string) => Promise<boolean>;
  
  // Role management (admin only)
  assignRole: (userId: string, role: Role, notes?: string) => Promise<{ success: boolean; error?: string }>;
  
  // Utilities
  refreshRole: () => Promise<void>;
  isAdmin: boolean;
  isModerator: boolean;
  isProducer: boolean;
  isPerformer: boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

interface RoleProviderProps {
  children: React.ReactNode;
}

export const RoleProvider: React.FC<RoleProviderProps> = ({ children }) => {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [role, setRole] = useState<Role>('performer');
  const [orgMemberships, setOrgMemberships] = useState<OrgMembership[]>([]);
  const [isProducer, setIsProducer] = useState(false);
  const [isPerformer, setIsPerformer] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Refresh role from service using getUserRoles() for multi-role support
  const refreshRole = useCallback(async () => {
    if (!user || !isAuthenticated) {
      setRole('performer');
      setOrgMemberships([]);
      setIsProducer(false);
      setIsPerformer(false);
      setIsAdmin(false);
      setIsModerator(false);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      const roleSet = await roleService.getUserRoles(user.id);

      // Set multi-role state
      setOrgMemberships(roleSet.orgMemberships);
      setIsProducer(roleSet.isProducer);
      setIsPerformer(roleSet.isPerformer);
      setIsAdmin(roleSet.isAdmin);
      setIsModerator(roleSet.isModerator);

      // Derive backward-compatible single role from the role set
      // Priority: admin > moderator > first global role > 'performer'
      if (roleSet.isAdmin) {
        setRole('admin');
      } else if (roleSet.isModerator) {
        setRole('moderator');
      } else if (roleSet.globalRoles.length > 0) {
        setRole(roleSet.globalRoles[0]);
      } else if (roleSet.isProducer) {
        setRole('producer');
      } else {
        setRole('performer');
      }
    } catch (error) {
      console.error('Error fetching user role:', error);
      setRole('performer');
      setOrgMemberships([]);
      setIsProducer(false);
      setIsPerformer(false);
      setIsAdmin(false);
      setIsModerator(false);
    } finally {
      setIsLoading(false);
    }
  }, [user, isAuthenticated]);

  // Initialize role when auth state changes
  useEffect(() => {
    if (authLoading) return; // Wait for auth to complete

    if (isAuthenticated && user) {
      refreshRole();
    } else {
      setRole('performer');
      setOrgMemberships([]);
      setIsProducer(false);
      setIsPerformer(false);
      setIsAdmin(false);
      setIsModerator(false);
      setIsLoading(false);
    }
  }, [isAuthenticated, user, authLoading, refreshRole]);

  // Subscribe to real-time role changes
  useEffect(() => {
    if (!user || !isAuthenticated) return;

    const subscription = roleService.subscribeToRoleChanges(user.id, (newRole: Role) => {
      console.log('Role changed via real-time subscription:', newRole);
      setRole(newRole);
      // Trigger a full refresh to update org memberships and booleans
      refreshRole();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [user, isAuthenticated, refreshRole]);

  // Permission checking functions
  const hasPermission = useCallback((permission: Permission): boolean => {
    if (!isAuthenticated) return false;
    
    const combinedPermissions: Permission[] = [
      ...getRolePermissions(role),
      ...(isProducer ? getRolePermissions('producer') : []),
      ...(isPerformer ? getRolePermissions('performer') : []),
    ];
    return checkPermissionInList(permission, combinedPermissions);
  }, [role, isProducer, isPerformer, isAuthenticated]);

  const hasRole = useCallback((requiredRole: Role): boolean => {
    return role === requiredRole;
  }, [role]);

  const hasRoleOrHigher = useCallback((requiredRole: Role): boolean => {
    return roleService.hasRoleOrHigher(role, requiredRole);
  }, [role]);

  // Async permission functions
  const canAccessShow = useCallback(async (showId: string): Promise<boolean> => {
    if (!isAuthenticated || !user) return false;
    return await roleService.canAccessShow(showId, user.id);
  }, [isAuthenticated, user]);

  const canManageUser = useCallback(async (userId: string): Promise<boolean> => {
    if (!isAuthenticated || !user) return false;
    return await roleService.canManageUser(userId);
  }, [isAuthenticated, user]);

  // Role assignment function (admin only)
  const assignRole = useCallback(async (
    userId: string, 
    newRole: Role, 
    notes?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const { data, error } = await roleService.assignRole(userId, newRole, notes);
      
      if (error) {
        return { success: false, error: error.message };
      }
      
      return { success: true };
    } catch (err) {
      return { success: false, error: 'An unexpected error occurred' };
    }
  }, []);

  // Role booleans are managed as state via getUserRoles()

  const value: RoleContextType = {
    // State
    role,
    isLoading: isLoading || authLoading,
    
    // Multi-role
    orgMemberships,
    
    // Permission checking
    hasPermission,
    hasRole,
    hasRoleOrHigher,
    
    // Async permissions
    canAccessShow,
    canManageUser,
    
    // Role management
    assignRole,
    
    // Utilities
    refreshRole,
    isAdmin,
    isModerator,
    isProducer,
    isPerformer
  };

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
};

// Hook to use role context
export const useRole = (): RoleContextType => {
  const context = useContext(RoleContext);
  if (context === undefined) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
};

// Helper hook for permission checking
export const usePermission = (permission: Permission): boolean => {
  const { hasPermission } = useRole();
  return hasPermission(permission);
};

// Helper hook for role checking
export const useHasRole = (requiredRole: Role): boolean => {
  const { hasRole } = useRole();
  return hasRole(requiredRole);
};

// Helper hook for hierarchical role checking
export const useHasRoleOrHigher = (requiredRole: Role): boolean => {
  const { hasRoleOrHigher } = useRole();
  return hasRoleOrHigher(requiredRole);
};

// Convenience hooks for specific roles
export const useIsAdmin = (): boolean => {
  const { isAdmin } = useRole();
  return isAdmin;
};

export const useIsModerator = (): boolean => {
  const { isModerator } = useRole();
  return isModerator;
};

export const useIsProducer = (): boolean => {
  const { isProducer } = useRole();
  return isProducer;
};

export const useIsPerformer = (): boolean => {
  const { isPerformer } = useRole();
  return isPerformer;
};

// Helper functions (could be moved to roleService if needed elsewhere)
function getRolePermissions(role: Role): Permission[] {
  const rolePermissions: Record<Role, Permission[]> = {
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

  return rolePermissions[role] || [];
}

function checkPermissionInList(permission: Permission, permissions: Permission[]): boolean {
  return permissions.some(p => 
    p.resource === permission.resource && 
    p.action === permission.action && 
    (!permission.scope || p.scope === permission.scope || p.scope === 'all')
  );
}

// Re-export commonly used permissions and types for convenience
export { PERMISSIONS, type Role, type Permission } from '../services/role-service';