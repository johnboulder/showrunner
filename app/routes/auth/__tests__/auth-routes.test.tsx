// Auth Route Components Tests
// Testing authentication callback and verification routes

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// Create a stable mock supabase object and mock via getter
const mockSupabase = {
  auth: {
    setSession: jest.fn(),
  },
};

// Mock supabase
jest.mock('../../../config/supabase', () => {
  const actual = jest.requireActual('../../../config/supabase');
  return {
    get supabase() { return mockSupabase; },
    buildAppUrl: actual.buildAppUrl,
  };
});

// Mock useNavigate
const mockNavigate = jest.fn();
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Test wrapper
const TestWrapper: React.FC<{ children: React.ReactNode; initialEntries?: string[] }> = ({ 
  children, 
  initialEntries = ['/'] 
}) => (
  <MemoryRouter initialEntries={initialEntries}>
    {children}
  </MemoryRouter>
);

describe('Auth Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  describe('AuthCallback Component', () => {
    let AuthCallbackComponent: React.ComponentType;

    beforeEach(async () => {
      // Dynamically import the component
      const module = await import('../callback');
      AuthCallbackComponent = module.default;
    });

    describe('Component Rendering', () => {
      it('should render loading state', () => {
        render(
          <TestWrapper>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByText('Completing authentication...')).toBeInTheDocument();
      });

      it('should have proper Bootstrap container structure', () => {
        const { container } = render(
          <TestWrapper>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        const containerElement = container.querySelector('.container');
        expect(containerElement).toBeInTheDocument();
        expect(containerElement).toHaveClass('d-flex', 'justify-content-center', 'align-items-center', 'min-vh-100');
      });

      it('should have spinner with proper accessibility', () => {
        render(
          <TestWrapper>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        const spinner = screen.getByRole('status');
        expect(spinner).toHaveClass('spinner-border');
      });
    });

    describe('Error Handling', () => {
      it('should handle auth callback errors', async () => {
        render(
          <TestWrapper initialEntries={['/auth/callback?error=access_denied&error_description=User%20denied%20access']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login?error=auth_failed');
        });
      });

      it('should handle missing tokens', async () => {
        render(
          <TestWrapper initialEntries={['/auth/callback']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login');
        });
      });

      it('should handle session error during recovery flow', async () => {
        const { supabase } = require('../../../config/supabase');
        supabase.auth.setSession.mockResolvedValue({
          data: null,
          error: { message: 'Invalid session' }
        });

        render(
          <TestWrapper initialEntries={['/auth/callback?type=recovery&access_token=test&refresh_token=test']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login?error=recovery_failed');
        });
      });
    });

    describe('Recovery Flow', () => {
      it('should handle recovery callback with valid tokens', async () => {
        const { supabase } = require('../../../config/supabase');
        supabase.auth.setSession.mockResolvedValue({
          data: { session: { user: { id: '123' } } },
          error: null
        });

        render(
          <TestWrapper initialEntries={['/auth/callback?type=recovery&access_token=valid_token&refresh_token=valid_refresh']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockLocalStorage.setItem).toHaveBeenCalledWith('recovery_session', 'true');
          expect(mockNavigate).toHaveBeenCalledWith('/auth/reset-password?recovery=true');
        });
      });

      it('should handle recovery with localStorage flag', async () => {
        const { supabase } = require('../../../config/supabase');
        mockLocalStorage.getItem.mockReturnValue('true');
        supabase.auth.setSession.mockResolvedValue({
          data: { session: { user: { id: '123' } } },
          error: null
        });

        render(
          <TestWrapper initialEntries={['/auth/callback?access_token=valid_token&refresh_token=valid_refresh']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/auth/reset-password?recovery=true');
        });
      });
    });

    describe('Regular Auth Flow', () => {
      it('should handle regular auth callback with valid tokens', async () => {
        const { supabase } = require('../../../config/supabase');
        supabase.auth.setSession.mockResolvedValue({
          data: { session: { user: { id: '123' } } },
          error: null
        });

        render(
          <TestWrapper initialEntries={['/auth/callback?access_token=valid_token&refresh_token=valid_refresh']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/shows/producing');
        });
      });

      it('should handle session error during regular flow', async () => {
        const { supabase } = require('../../../config/supabase');
        supabase.auth.setSession.mockResolvedValue({
          data: null,
          error: { message: 'Session error' }
        });

        render(
          <TestWrapper initialEntries={['/auth/callback?access_token=invalid_token&refresh_token=invalid_refresh']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login?error=auth_failed');
        });
      });
    });

    describe('Exception Handling', () => {
      it('should handle unexpected errors gracefully', async () => {
        const { supabase } = require('../../../config/supabase');
        supabase.auth.setSession.mockRejectedValue(new Error('Network error'));

        render(
          <TestWrapper initialEntries={['/auth/callback?access_token=valid_token&refresh_token=valid_refresh']}>
            <AuthCallbackComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login?error=unknown');
        });
      });
    });
  });

  describe('AuthVerify Component', () => {
    let AuthVerifyComponent: React.ComponentType;

    beforeEach(async () => {
      // Dynamically import the component
      const module = await import('../verify');
      AuthVerifyComponent = module.default;
    });

    // Mock window.location.href
    const mockLocationHref = jest.fn();
    Object.defineProperty(window, 'location', {
      value: {
        origin: 'http://localhost:3000',
        href: '',
      },
      configurable: true,
    });

    beforeEach(() => {
      mockLocationHref.mockClear();
      Object.defineProperty(window.location, 'href', {
        set: mockLocationHref,
        configurable: true,
      });
    });

    describe('Component Rendering', () => {
      it('should render loading state', () => {
        render(
          <TestWrapper>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByText('Verifying...')).toBeInTheDocument();
      });

      it('should have proper Bootstrap styling', () => {
        const { container } = render(
          <TestWrapper>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        const containerElement = container.querySelector('.container');
        expect(containerElement).toHaveClass('d-flex', 'justify-content-center', 'align-items-center', 'min-vh-100');
      });
    });

    describe('Recovery Flow Verification', () => {
      it('should handle recovery type verification', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=recovery&token=recovery_token']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockLocalStorage.setItem).toHaveBeenCalledWith('recovery_session', 'true');
          expect(mockLocationHref).toHaveBeenCalledWith(
            expect.stringContaining('/auth/callback?type=recovery&token=recovery_token')
          );
        });
      });

      it('should pass through all URL parameters for recovery', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=recovery&token=test&access_token=at&refresh_token=rt']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockLocationHref).toHaveBeenCalledWith(
            expect.stringMatching(/type=recovery.*token=test.*access_token=at.*refresh_token=rt/)
          );
        });
      });
    });

    describe('Signup Flow Verification', () => {
      it('should handle signup type verification', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=signup&token=signup_token']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockLocationHref).toHaveBeenCalledWith(
            expect.stringContaining('/auth/callback?type=signup&token=signup_token')
          );
        });
      });

      it('should not set recovery flag for signup', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=signup&token=signup_token']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockLocalStorage.setItem).not.toHaveBeenCalledWith('recovery_session', 'true');
        });
      });
    });

    describe('Default Handling', () => {
      it('should handle unknown verification types', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=unknown&token=test']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          // Unknown types should navigate to login with error, not redirect to callback
          expect(mockNavigate).toHaveBeenCalledWith('/login?error=unknown_verification');
        });
      });

      it('should handle verification without type parameter', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?token=test']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          // No type parameter should also navigate to login with error
          expect(mockNavigate).toHaveBeenCalledWith('/login?error=unknown_verification');
        });
      });
    });

    describe('URL Parameter Handling', () => {
      it('should preserve redirect_to parameter', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=signup&token=test&redirect_to=/dashboard']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          expect(mockLocationHref).toHaveBeenCalledWith(
            expect.stringMatching(/redirect_to=%2Fdashboard/)
          );
        });
      });

      it('should handle multiple parameters correctly', async () => {
        render(
          <TestWrapper initialEntries={['/auth/verify?type=recovery&token=abc&param1=value1&param2=value2']}>
            <AuthVerifyComponent />
          </TestWrapper>
        );

        await waitFor(() => {
          const callUrl = mockLocationHref.mock.calls[0][0];
          expect(callUrl).toContain('type=recovery');
          expect(callUrl).toContain('token=abc');
          expect(callUrl).toContain('param1=value1');
          expect(callUrl).toContain('param2=value2');
        });
      });

      it('preserves GitHub Pages BASE_URL subpath when redirecting to /auth/callback', async () => {
        const prevBase = (globalThis as any).__IMPORT_META_ENV__?.BASE_URL;
        (globalThis as any).__IMPORT_META_ENV__.BASE_URL = '/showrunner/';
        try {
          render(
            <TestWrapper initialEntries={['/auth/verify?type=signup&token=subpath_tok']}>
              <AuthVerifyComponent />
            </TestWrapper>
          );

          await waitFor(() => {
            expect(mockLocationHref).toHaveBeenCalledWith(
              expect.stringContaining('/showrunner/auth/callback?type=signup&token=subpath_tok')
            );
          });
        } finally {
          (globalThis as any).__IMPORT_META_ENV__.BASE_URL = prevBase;
        }
      });
    });
  });
});