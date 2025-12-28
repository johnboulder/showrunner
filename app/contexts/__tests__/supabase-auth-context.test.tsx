// SupabaseAuthContext Unit Tests - Following TDD Constitutional Requirement
// Tests written first, implementation follows

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';

// Mock Supabase and auth helpers before importing
const mockSession = {
  user: {
    id: 'user-123',
    email: 'test@example.com',
    user_metadata: { name: 'Test User' }
  },
  access_token: 'mock-token'
};

const mockSupabase = {
  auth: {
    getSession: jest.fn(),
    onAuthStateChange: jest.fn()
  }
};

const mockAuthHelpers = {
  signIn: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
  resetPassword: jest.fn(),
  updatePassword: jest.fn()
};

jest.mock('../../config/supabase', () => ({
  get supabase() { return mockSupabase; },
  get authHelpers() { return mockAuthHelpers; }
}));

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock window.location
delete (window as any).location;
(window as any).location = {
  pathname: '/',
  search: ''
};

// Import after mocking
import { AuthProvider, useAuth } from '../supabase-auth-context';

// Test wrapper component
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AuthProvider>{children}</AuthProvider>
);

// Test component for hook testing
const TestComponent: React.FC = () => {
  const auth = useAuth();
  return (
    <div>
      <div data-testid="user-id">{auth.user?.id || 'null'}</div>
      <div data-testid="user-email">{auth.user?.email || 'null'}</div>
      <div data-testid="isLoading">{auth.isLoading.toString()}</div>
      <div data-testid="isAuthenticated">{auth.isAuthenticated.toString()}</div>
      <div data-testid="isRecoverySession">{auth.isRecoverySession.toString()}</div>
    </div>
  );
};

describe('SupabaseAuthContext', () => {
  let mockSubscription: { unsubscribe: jest.Mock };
  let authStateChangeCallback: (event: string, session: any) => void;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    
    // Mock subscription
    mockSubscription = { unsubscribe: jest.fn() };
    
    // Default mock implementations
    mockSupabase.auth.getSession.mockResolvedValue({
      data: { session: null }
    });
    
    mockSupabase.auth.onAuthStateChange.mockImplementation((callback) => {
      authStateChangeCallback = callback;
      return { data: { subscription: mockSubscription } };
    });
    
    mockAuthHelpers.signIn.mockResolvedValue({ error: null });
    mockAuthHelpers.signUp.mockResolvedValue({ error: null });
    mockAuthHelpers.signOut.mockResolvedValue({ error: null });
    mockAuthHelpers.resetPassword.mockResolvedValue({ error: null });
    mockAuthHelpers.updatePassword.mockResolvedValue({ error: null });

    // Reset location
    (window as any).location.pathname = '/';
    (window as any).location.search = '';
  });

  describe('AuthProvider Initialization', () => {
    it('should initialize with loading state', () => {
      render(<TestComponent />, { wrapper: TestWrapper });

      expect(screen.getByTestId('isLoading')).toHaveTextContent('true');
      expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('false');
      expect(screen.getByTestId('user-id')).toHaveTextContent('null');
    });

    it('should set up auth state change listener', async () => {
      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(mockSupabase.auth.onAuthStateChange).toHaveBeenCalledWith(
          expect.any(Function)
        );
      });
    });

    it('should get initial session on mount', async () => {
      mockSupabase.auth.getSession.mockResolvedValueOnce({
        data: { session: mockSession }
      });

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(mockSupabase.auth.getSession).toHaveBeenCalled();
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
        expect(screen.getByTestId('user-id')).toHaveTextContent('user-123');
        expect(screen.getByTestId('user-email')).toHaveTextContent('test@example.com');
      });
    });

    it('should handle no initial session', async () => {
      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('isLoading')).toHaveTextContent('false');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
        expect(screen.getByTestId('user-id')).toHaveTextContent('null');
      });
    });

    it('should cleanup subscription on unmount', async () => {
      const { unmount } = render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(mockSupabase.auth.onAuthStateChange).toHaveBeenCalled();
      });

      unmount();
      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('Recovery Session Detection', () => {
    describe('Initial session recovery detection', () => {
      it('should detect recovery session from localStorage flag', async () => {
        localStorageMock.getItem.mockReturnValue('true');
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('true');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
          expect(screen.getByTestId('user-id')).toHaveTextContent('null');
        });

        expect(localStorageMock.setItem).toHaveBeenCalledWith('recovery_session', 'true');
      });

      it('should detect recovery session from URL path', async () => {
        (window as any).location.pathname = '/auth/reset-password';
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('true');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
        });
      });

      it('should detect recovery session from URL search params', async () => {
        (window as any).location.search = '?recovery=true';
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('true');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
        });
      });

      it('should set normal session when no recovery indicators', async () => {
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('false');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
          expect(screen.getByTestId('user-id')).toHaveTextContent('user-123');
        });
      });
    });

    describe('Auth state change recovery detection', () => {
      it('should detect recovery session from PASSWORD_RECOVERY event', async () => {
        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(authStateChangeCallback).toBeDefined();
        });

        act(() => {
          authStateChangeCallback('PASSWORD_RECOVERY', mockSession);
        });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('true');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
          expect(screen.getByTestId('user-id')).toHaveTextContent('null');
        });

        expect(localStorageMock.setItem).toHaveBeenCalledWith('recovery_session', 'true');
      });

      it('should detect recovery session from localStorage flag during TOKEN_REFRESHED', async () => {
        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(authStateChangeCallback).toBeDefined();
        });

        localStorageMock.getItem.mockReturnValue('true');

        act(() => {
          authStateChangeCallback('TOKEN_REFRESHED', mockSession);
        });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('true');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
        });
      });

      it('should set normal authenticated session for SIGNED_IN event', async () => {
        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(authStateChangeCallback).toBeDefined();
        });

        act(() => {
          authStateChangeCallback('SIGNED_IN', mockSession);
        });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('false');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
          expect(screen.getByTestId('user-id')).toHaveTextContent('user-123');
        });

        expect(localStorageMock.removeItem).toHaveBeenCalledWith('recovery_session');
      });

      it('should clear session for SIGNED_OUT event', async () => {
        // Start with authenticated state
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        render(<TestComponent />, { wrapper: TestWrapper });

        await waitFor(() => {
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
        });

        act(() => {
          authStateChangeCallback('SIGNED_OUT', null);
        });

        await waitFor(() => {
          expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('false');
          expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
          expect(screen.getByTestId('user-id')).toHaveTextContent('null');
        });

        expect(localStorageMock.removeItem).toHaveBeenCalledWith('recovery_session');
      });
    });
  });

  describe('Authentication Methods', () => {
    describe('signIn', () => {
      it('should delegate to authHelpers.signIn', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.signIn).toBeDefined();
        });

        await act(async () => {
          await result.current.signIn('test@example.com', 'password');
        });

        expect(mockAuthHelpers.signIn).toHaveBeenCalledWith('test@example.com', 'password');
      });

      it('should return error from authHelpers', async () => {
        const mockError = { message: 'Invalid credentials' };
        mockAuthHelpers.signIn.mockResolvedValueOnce({ error: mockError });

        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.signIn).toBeDefined();
        });

        let response;
        await act(async () => {
          response = await result.current.signIn('test@example.com', 'wrongpassword');
        });

        expect(response).toEqual({ error: mockError });
      });
    });

    describe('signUp', () => {
      it('should delegate to authHelpers.signUp', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.signUp).toBeDefined();
        });

        await act(async () => {
          await result.current.signUp('newuser@example.com', 'password');
        });

        expect(mockAuthHelpers.signUp).toHaveBeenCalledWith('newuser@example.com', 'password');
      });
    });

    describe('signOut', () => {
      it('should delegate to authHelpers.signOut', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.signOut).toBeDefined();
        });

        await act(async () => {
          await result.current.signOut();
        });

        expect(mockAuthHelpers.signOut).toHaveBeenCalled();
      });
    });

    describe('resetPassword', () => {
      it('should delegate to authHelpers.resetPassword', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.resetPassword).toBeDefined();
        });

        await act(async () => {
          await result.current.resetPassword('test@example.com');
        });

        expect(mockAuthHelpers.resetPassword).toHaveBeenCalledWith('test@example.com');
      });
    });

    describe('updatePassword', () => {
      it('should delegate to authHelpers.updatePassword', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.updatePassword).toBeDefined();
        });

        await act(async () => {
          await result.current.updatePassword('newpassword');
        });

        expect(mockAuthHelpers.updatePassword).toHaveBeenCalledWith('newpassword');
      });
    });
  });

  describe('Utility Methods', () => {
    describe('getToken', () => {
      it('should return access token from current session', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        // Mock fresh session call for getToken
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        let token;
        await act(async () => {
          token = await result.current.getToken();
        });

        expect(token).toBe('mock-token');
      });

      it('should return null when no session', async () => {
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: null }
        });

        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        let token;
        await act(async () => {
          token = await result.current.getToken();
        });

        expect(token).toBeNull();
      });
    });

    describe('getUserId', () => {
      it('should return user ID when authenticated', async () => {
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.user?.id).toBe('user-123');
        });

        const userId = result.current.getUserId();
        expect(userId).toBe('user-123');
      });

      it('should return null when not authenticated', async () => {
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.user).toBeNull();
        });

        const userId = result.current.getUserId();
        expect(userId).toBeNull();
      });
    });

    describe('completePasswordRecovery', () => {
      it('should complete password recovery and authenticate user', async () => {
        // Start with recovery session
        localStorageMock.getItem.mockReturnValue('true');
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        await waitFor(() => {
          expect(result.current.isRecoverySession).toBe(true);
          expect(result.current.isAuthenticated).toBe(false);
        });

        // Mock session is still available for completion
        mockSupabase.auth.getSession.mockResolvedValueOnce({
          data: { session: mockSession }
        });

        act(() => {
          result.current.completePasswordRecovery();
        });

        await waitFor(() => {
          expect(result.current.isRecoverySession).toBe(false);
          expect(result.current.isAuthenticated).toBe(true);
          expect(result.current.user?.id).toBe('user-123');
        });

        expect(localStorageMock.removeItem).toHaveBeenCalledWith('recovery_session');
      });

      it('should handle completion when no session available', async () => {
        // Start with recovery session but no current session
        const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

        act(() => {
          result.current.completePasswordRecovery();
        });

        await waitFor(() => {
          expect(result.current.isRecoverySession).toBe(false);
        });

        expect(localStorageMock.removeItem).toHaveBeenCalledWith('recovery_session');
      });
    });
  });

  describe('State Properties', () => {
    it('should correctly compute isAuthenticated (session exists and not recovery)', async () => {
      mockSupabase.auth.getSession.mockResolvedValueOnce({
        data: { session: mockSession }
      });

      const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(true);
        expect(result.current.session).toBeTruthy();
        expect(result.current.isRecoverySession).toBe(false);
      });
    });

    it('should return false for isAuthenticated during recovery session', async () => {
      localStorageMock.getItem.mockReturnValue('true');
      mockSupabase.auth.getSession.mockResolvedValueOnce({
        data: { session: mockSession }
      });

      const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(false);
        expect(result.current.session).toBeTruthy();
        expect(result.current.isRecoverySession).toBe(true);
      });
    });

    it('should return false for isAuthenticated when no session', async () => {
      const { result } = renderHook(() => useAuth(), { wrapper: TestWrapper });

      await waitFor(() => {
        expect(result.current.isAuthenticated).toBe(false);
        expect(result.current.session).toBeNull();
        expect(result.current.isRecoverySession).toBe(false);
      });
    });
  });

  describe('Error Handling', () => {
    it('should throw error when useAuth is used outside provider', () => {
      // Suppress console error for this test
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      expect(() => renderHook(() => useAuth())).toThrow(
        'useAuth must be used within an AuthProvider'
      );
      
      consoleSpy.mockRestore();
    });

    it('should handle auth state change errors gracefully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(authStateChangeCallback).toBeDefined();
      });

      // This should not throw
      act(() => {
        authStateChangeCallback('SIGNED_IN', mockSession);
      });

      await waitFor(() => {
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });

      expect(consoleSpy).toHaveBeenCalledWith('Auth state change:', 'SIGNED_IN', mockSession);
      consoleSpy.mockRestore();
    });
  });

  describe('Edge Cases', () => {
    it('should handle session with no user gracefully', async () => {
      const sessionWithoutUser = { ...mockSession, user: null };
      mockSupabase.auth.getSession.mockResolvedValueOnce({
        data: { session: sessionWithoutUser }
      });

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
        expect(screen.getByTestId('user-id')).toHaveTextContent('null');
      });
    });

    it('should handle session with no email gracefully', async () => {
      const sessionWithoutEmail = {
        ...mockSession,
        user: { ...mockSession.user, email: null }
      };
      mockSupabase.auth.getSession.mockResolvedValueOnce({
        data: { session: sessionWithoutEmail }
      });

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('user-email')).toHaveTextContent('null');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('true');
      });
    });

    it('should handle recovery session followed by SIGNED_OUT event', async () => {
      localStorageMock.getItem.mockReturnValue('true');
      mockSupabase.auth.getSession.mockResolvedValueOnce({
        data: { session: mockSession }
      });

      render(<TestComponent />, { wrapper: TestWrapper });

      await waitFor(() => {
        expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('true');
      });

      // SIGNED_OUT should not trigger recovery logic
      act(() => {
        authStateChangeCallback('SIGNED_OUT', null);
      });

      await waitFor(() => {
        expect(screen.getByTestId('isRecoverySession')).toHaveTextContent('false');
        expect(screen.getByTestId('isAuthenticated')).toHaveTextContent('false');
      });
    });
  });
});

