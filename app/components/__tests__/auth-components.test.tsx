// Simple Authentication Component Tests - Focused on Basic Functionality
// These tests verify core component behavior without complex mocks

import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

// Mock the auth context with simple return values
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({
    signIn: jest.fn(),
    signUp: jest.fn(),
    resetPassword: jest.fn(),
    updatePassword: jest.fn(),
    completePasswordRecovery: jest.fn(),
    isAuthenticated: false,
    session: null,
    isRecoverySession: false,
  }),
}));

// Create stable supabase mock and expose via getter
const mockSupabase = {
  auth: {
    setSession: jest.fn(),
    getSession: jest.fn(() => Promise.resolve({ data: { session: null }, error: null })),
  },
};

// Mock Supabase config
jest.mock('../../config/supabase', () => ({
  get supabase() { return mockSupabase; },
}));

// Mock react-router for cleaner tests
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  Navigate: ({ to }: { to: string }) => <div data-testid="navigate">{to}</div>,
  useSearchParams: () => [new URLSearchParams(), jest.fn()],
}));

import LoginPage from '../login-page';
import { SupabaseLoginPage } from '../supabase-login-page';

// Test wrapper
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <MemoryRouter>
    {children}
  </MemoryRouter>
);

describe('Authentication Component Integration', () => {
  describe('LoginPage', () => {
    it('should render without crashing', () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      // Should render the main sign in form
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    });

    it('should display login form elements', () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      // Check for form presence
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter email/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter password/i)).toBeInTheDocument();
    });

    it('should have sign up toggle option', () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      expect(screen.getByText("Don't have an account? Sign Up")).toBeInTheDocument();
    });

    it('should have forgot password option', () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      expect(screen.getByText('Forgot Password?')).toBeInTheDocument();
    });
  });

  describe('SupabaseLoginPage', () => {
    it('should render sign in form by default', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter email')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter password')).toBeInTheDocument();
    });

    it('should have required form fields', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      const emailInput = screen.getByPlaceholderText('Enter email');
      const passwordInput = screen.getByPlaceholderText('Enter password');

      expect(emailInput).toBeRequired();
      expect(passwordInput).toBeRequired();
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(passwordInput).toHaveAttribute('type', 'password');
    });

    it('should show sign up/sign in toggle', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      expect(screen.getByText("Don't have an account? Sign Up")).toBeInTheDocument();
    });

    it('should show forgot password link', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      expect(screen.getByText('Forgot Password?')).toBeInTheDocument();
    });

    it('should be accessible with proper form structure', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      // Check for form element (using querySelector since form might not have proper role)
      expect(document.querySelector('form')).toBeInTheDocument();
      
      // Check for button roles
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: "Don't have an account? Sign Up" })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Forgot Password?' })).toBeInTheDocument();
    });
  });

  describe('Component Integration', () => {
    it('should render both components consistently', () => {
      const { rerender } = render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      // Check LoginPage renders sign in
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();

      rerender(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      // Check SupabaseLoginPage also renders sign in
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    });

    it('should have consistent form elements', () => {
      const { rerender } = render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>
      );

      // LoginPage form elements
      expect(screen.getByPlaceholderText(/enter email/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter password/i)).toBeInTheDocument();

      rerender(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      // SupabaseLoginPage form elements  
      expect(screen.getByPlaceholderText('Enter email')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter password')).toBeInTheDocument();
    });

    it('should maintain Bootstrap styling classes', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      // Check for Bootstrap container structure
      const container = document.querySelector('.container');
      expect(container).toBeInTheDocument();
      expect(container).toHaveClass('mt-5');

      // Check for card structure
      const card = document.querySelector('.card');
      expect(card).toBeInTheDocument();

      // Check for form controls
      const formControls = document.querySelectorAll('.form-control');
      expect(formControls.length).toBeGreaterThan(0);

      // Check for buttons with Bootstrap classes
      const buttons = document.querySelectorAll('.btn');
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe('Error Boundary Resilience', () => {
    it('should not crash with minimal props', () => {
      expect(() => {
        render(
          <TestWrapper>
            <LoginPage />
          </TestWrapper>
        );
      }).not.toThrow();

      expect(() => {
        render(
          <TestWrapper>
            <SupabaseLoginPage />
          </TestWrapper>
        );
      }).not.toThrow();
    });

    it('should handle router context properly', () => {
      // Test without router context should still work with our TestWrapper
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    });
  });

  describe('Authentication State Handling', () => {
    it('should render login form when not authenticated', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      // Should show login form, not redirect
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
      expect(screen.queryByTestId('navigate')).not.toBeInTheDocument();
    });
  });

  describe('Form Validation Attributes', () => {
    it('should have proper input validation', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      const emailInput = screen.getByPlaceholderText('Enter email');
      const passwordInput = screen.getByPlaceholderText('Enter password');

      // Email validation
      expect(emailInput).toHaveAttribute('type', 'email');
      expect(emailInput).toBeRequired();

      // Password validation
      expect(passwordInput).toHaveAttribute('type', 'password');
      expect(passwordInput).toBeRequired();
    });

    it('should have proper button types', () => {
      render(
        <TestWrapper>
          <SupabaseLoginPage />
        </TestWrapper>
      );

      const submitButton = screen.getByRole('button', { name: 'Sign In' });
      expect(submitButton).toHaveAttribute('type', 'submit');

      const toggleButton = screen.getByRole('button', { name: "Don't have an account? Sign Up" });
      expect(toggleButton).toHaveAttribute('type', 'button');

      const forgotButton = screen.getByRole('button', { name: 'Forgot Password?' });
      expect(forgotButton).toHaveAttribute('type', 'button');
    });
  });
});