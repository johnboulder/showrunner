import React, { createContext, useContext } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { jest } from '@jest/globals';
import type { Role } from '../../services/role-service';

// Mock user data for testing
export const mockUsers = {
  admin: {
    id: 'admin-user-id',
    email: 'admin@test.com',
    role: 'admin' as Role
  },
  moderator: {
    id: 'moderator-user-id', 
    email: 'moderator@test.com',
    role: 'moderator' as Role
  },
  producer: {
    id: 'producer-user-id',
    email: 'producer@test.com', 
    role: 'producer' as Role
  },
  performer: {
    id: 'performer-user-id',
    email: 'performer@test.com',
    role: 'performer' as Role
  }
};

// Mock Auth Context
interface MockAuthContextType {
  user: { id: string; email: string; role: Role } | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isRecoverySession: boolean;
  signIn: jest.Mock;
  signOut: jest.Mock;
  resetPassword: jest.Mock;
  updatePassword: jest.Mock;
  getToken: jest.Mock;
  getUserId: jest.Mock;
  completePasswordRecovery: jest.Mock;
}

const MockAuthContext = createContext<MockAuthContextType | undefined>(undefined);

export const useMockAuth = () => {
  const context = useContext(MockAuthContext);
  if (!context) {
    throw new Error('useMockAuth must be used within MockAuthProvider');
  }
  return context;
};

// Mock Role Context
interface MockRoleContextType {
  role: Role;
  isLoading: boolean;
  hasPermission: jest.Mock;
  hasRole: jest.Mock;
  hasRoleOrHigher: jest.Mock;
  checkPermissionAsync: jest.Mock;
  assignRole: jest.Mock;
  removeRole: jest.Mock;
  isAdmin: boolean;
  isModerator: boolean;
  isProducer: boolean;
  isPerformer: boolean;
}

const MockRoleContext = createContext<MockRoleContextType | undefined>(undefined);

export const useMockRole = () => {
  const context = useContext(MockRoleContext);
  if (!context) {
    throw new Error('useMockRole must be used within MockRoleProvider');
  }
  return context;
};

// Custom render with providers
interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialRole?: Role;
  isAuthenticated?: boolean;
  user?: typeof mockUsers.admin;
}

export const renderWithProviders = (
  ui: React.ReactElement,
  {
    initialRole = 'producer',
    isAuthenticated = true,
    user = mockUsers.producer,
    ...renderOptions
  }: CustomRenderOptions = {}
) => {
  // Mock the auth context value
  const mockAuthValue: MockAuthContextType = {
    user: isAuthenticated ? user : null,
    isAuthenticated,
    isLoading: false,
    isRecoverySession: false,
    signIn: jest.fn(),
    signOut: jest.fn(),
    resetPassword: jest.fn(),
    updatePassword: jest.fn(),
    getToken: jest.fn(),
    getUserId: jest.fn(),
    completePasswordRecovery: jest.fn()
  };

  // Mock the role context value  
  const mockRoleValue: MockRoleContextType = {
    role: initialRole,
    isLoading: false,
    hasPermission: jest.fn(() => true),
    hasRole: jest.fn(() => true),
    hasRoleOrHigher: jest.fn(() => true),
    checkPermissionAsync: jest.fn(() => Promise.resolve(true)),
    assignRole: jest.fn(() => Promise.resolve({ success: true })),
    removeRole: jest.fn(() => Promise.resolve({ success: true })),
    isAdmin: initialRole === 'admin',
    isModerator: initialRole === 'moderator',
    isProducer: initialRole === 'producer', 
    isPerformer: initialRole === 'performer'
  };

  // Create wrapper with mock providers
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <MockAuthContext.Provider value={mockAuthValue}>
      <MockRoleContext.Provider value={mockRoleValue}>
        {children}
      </MockRoleContext.Provider>
    </MockAuthContext.Provider>
  );

  return render(ui, { wrapper: Wrapper, ...renderOptions });
};

// Test helpers for role-based components
export const setupRoleTest = (role: Role) => {
  const user = mockUsers[role as keyof typeof mockUsers];
  return {
    user,
    renderOptions: {
      initialRole: role,
      isAuthenticated: true,
      user
    }
  };
};

// Mock Supabase responses
export const mockSupabaseResponse = {
  success: (data: any) => ({ data, error: null }),
  error: (message: string) => ({ data: null, error: { message } })
};

// Test data factories
export const createMockShow = (overrides: Partial<any> = {}) => ({
  id: 'test-show-id',
  title: 'Test Show',
  description: 'A test show',
  created_by: 'user-id',
  created_at: new Date().toISOString(),
  ...overrides
});

export const createMockUserRole = (overrides: Partial<any> = {}) => ({
  id: 'role-id',
  user_id: 'user-id',
  role: 'producer',
  assigned_by: 'admin-id',
  assigned_at: new Date().toISOString(),
  is_active: true,
  notes: 'Test role assignment',
  ...overrides
});

// Permission test helpers
export const testPermissions = {
  USER_MANAGEMENT: { resource: 'users', action: 'manage' },
  SHOW_CREATE: { resource: 'shows', action: 'create' },
  SHOW_MANAGE_ALL: { resource: 'shows', action: 'manage', scope: 'all' },
  SHOW_MANAGE_OWN: { resource: 'shows', action: 'manage', scope: 'own' },
  PERFORMER_PROFILES_VIEW: { resource: 'performer_profiles', action: 'view' },
  PERFORMER_PROFILES_MANAGE: { resource: 'performer_profiles', action: 'manage' }
};

// Async test helpers
export const waitForAsyncUpdates = () => new Promise(resolve => setTimeout(resolve, 0));

// Basic test to satisfy Jest (test utilities file must have at least one test)
describe('Test Utils', () => {
  it('should export test utilities', () => {
    expect(mockUsers).toBeDefined();
    expect(renderWithProviders).toBeDefined();
    expect(setupRoleTest).toBeDefined();
    expect(mockSupabaseResponse).toBeDefined();
  });
});

export { render } from '@testing-library/react';
export * from '@testing-library/react';
export { default as userEvent } from '@testing-library/user-event';