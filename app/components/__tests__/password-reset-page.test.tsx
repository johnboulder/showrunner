import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PasswordResetPage } from '../password-reset-page';

// Extend Jest timeout for slower async UI
jest.setTimeout(15000);

// Mocks
jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: jest.fn(),
}));

jest.mock('../../config/supabase', () => {
  const actual = jest.requireActual('../../config/supabase');
  return {
    supabase: {
      auth: {
        setSession: jest.fn(),
      },
    },
    buildAppPath: actual.buildAppPath,
  };
});

// Mock useSearchParams from react-router
jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useSearchParams: jest.fn(),
}));

import { useAuth } from '../../contexts/supabase-auth-context';
import { supabase } from '../../config/supabase';
import { useSearchParams } from 'react-router';

const useAuthMock = useAuth as jest.MockedFunction<typeof useAuth>;
const setSessionMock = (supabase.auth.setSession as jest.MockedFunction<any>);
const useSearchParamsMock = useSearchParams as jest.MockedFunction<any>;

const setSearchParams = (params: Record<string, string | undefined>) => {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined) sp.append(k, v);
  });
  useSearchParamsMock.mockReturnValue([sp, jest.fn()]);
};

const baseAuth = () => ({
  // State
  user: null,
  session: null,
  isLoading: false,
  isAuthenticated: false,
  isRecoverySession: false,
  // Methods
  signIn: jest.fn().mockResolvedValue({ error: null }),
  signUp: jest.fn().mockResolvedValue({ error: null }),
  signOut: jest.fn().mockResolvedValue({ error: null }),
  resetPassword: jest.fn().mockResolvedValue({ error: null }),
  updatePassword: jest.fn().mockResolvedValue({ error: null }),
  completePasswordRecovery: jest.fn(),
  getToken: jest.fn().mockResolvedValue(null),
  getUserId: jest.fn().mockReturnValue(null),
}) as any;

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  // default: no relevant search params -> should be invalid
  setSearchParams({});
  useAuthMock.mockReturnValue(baseAuth());
});

describe('PasswordResetPage', () => {
  it('shows invalid reset link when no valid recovery indicators are present', async () => {
    render(<PasswordResetPage />);
    // Wait for effect to complete and show invalid card
    await screen.findByText('Invalid Reset Link', undefined, { timeout: 5000 });
    expect(
      screen.getByText(/This password reset link is invalid or has expired/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to Login' })).toHaveAttribute(
      'href',
      '/login'
    );
  });

  it('accepts recovery via URL tokens and shows reset form when setSession succeeds', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    useAuthMock.mockReturnValue(baseAuth());
    setSessionMock.mockResolvedValue({ data: {}, error: null });

    render(<PasswordResetPage />);

    // Wait for session check to finish
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });
    expect(localStorage.getItem('recovery_session')).toBe('true');

    // Form visible
    expect(screen.getByRole('button', { name: 'Update Password' })).toBeInTheDocument();
  });

  it('shows invalid error when setSession fails for recovery URL', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    useAuthMock.mockReturnValue(baseAuth());
    setSessionMock.mockResolvedValue({ data: null, error: { message: 'bad' } });

    render(<PasswordResetPage />);

    await screen.findByText('Invalid Reset Link', undefined, { timeout: 5000 });
    expect(screen.getByText(/Invalid password reset link/i)).toBeInTheDocument();
  });

  it('accepts recovery via isRecoverySession + session present', async () => {
    setSearchParams({ recovery: 'true' });
    useAuthMock.mockReturnValue({
      ...baseAuth(),
      isRecoverySession: true,
      session: {} as any,
    });

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });
    expect(screen.getByRole('button', { name: 'Update Password' })).toBeInTheDocument();
  });

  it('accepts recovery via localStorage flag', async () => {
    localStorage.setItem('recovery_session', 'true');
    setSearchParams({ recovery: 'true' });
    useAuthMock.mockReturnValue({
      ...baseAuth(),
      isRecoverySession: true,
      session: null,
    });

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });
  });

  it('validates mismatched passwords and too-short password', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    setSessionMock.mockResolvedValue({ data: {}, error: null });
    useAuthMock.mockReturnValue(baseAuth());

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });

    const user = userEvent.setup();

    // Mismatched
    await user.type(screen.getByPlaceholderText('Enter new password'), 'abcdef');
    await user.type(screen.getByPlaceholderText('Confirm new password'), 'abcdeg');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();

    // Too short
    await user.clear(screen.getByPlaceholderText('Enter new password'));
    await user.clear(screen.getByPlaceholderText('Confirm new password'));
    await user.type(screen.getByPlaceholderText('Enter new password'), 'abc');
    await user.type(screen.getByPlaceholderText('Confirm new password'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(
      screen.getByText('Password must be at least 6 characters long')
    ).toBeInTheDocument();
  });

  it('shows success and schedules redirect when updatePassword succeeds during recovery session', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    setSessionMock.mockResolvedValue({ data: {}, error: null });

    const updatePassword = jest.fn().mockResolvedValue({ error: null });
    const completePasswordRecovery = jest.fn();
    useAuthMock.mockReturnValue({
      ...baseAuth(),
      isRecoverySession: true,
      updatePassword,
      completePasswordRecovery,
    });

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });

    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText('Enter new password'), 'strongpass');
    await user.type(screen.getByPlaceholderText('Confirm new password'), 'strongpass');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    // Button shows loading then success alert appears
    await screen.findByText(
      'Password updated successfully! You can now use your new password to sign in.',
      undefined,
      { timeout: 5000 }
    );
    expect(completePasswordRecovery).toHaveBeenCalledTimes(1);
  });

  it('renders success and Continue button when updatePassword succeeds and not a recovery session', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    setSessionMock.mockResolvedValue({ data: {}, error: null });

    const updatePassword = jest.fn().mockResolvedValue({ error: null });
    useAuthMock.mockReturnValue({
      ...baseAuth(),
      isRecoverySession: false,
      updatePassword,
    });

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });

    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText('Enter new password'), 'strongpass');
    await user.type(screen.getByPlaceholderText('Confirm new password'), 'strongpass');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    await screen.findByText(
      'Password updated successfully! You can now use your new password to sign in.',
      undefined,
      { timeout: 5000 }
    );
    expect(screen.getByRole('button', { name: 'Continue to Shows' })).toHaveAttribute('href', '/shows');
  });

  it('shows backend error when updatePassword returns error', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    setSessionMock.mockResolvedValue({ data: {}, error: null });

    const updatePassword = jest.fn().mockResolvedValue({ error: { message: 'nope' } });
    useAuthMock.mockReturnValue({
      ...baseAuth(),
      isRecoverySession: true,
      updatePassword,
    });

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });

    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText('Enter new password'), 'strongpass');
    await user.type(screen.getByPlaceholderText('Confirm new password'), 'strongpass');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    await screen.findByText('nope', undefined, { timeout: 5000 });
  });

  it('shows unexpected error when updatePassword throws', async () => {
    setSearchParams({ type: 'recovery', access_token: 'a', refresh_token: 'r' });
    setSessionMock.mockResolvedValue({ data: {}, error: null });

    const updatePassword = jest.fn().mockRejectedValue(new Error('boom'));
    useAuthMock.mockReturnValue({
      ...baseAuth(),
      isRecoverySession: true,
      updatePassword,
    });

    render(<PasswordResetPage />);
    await screen.findByText('Reset Your Password', undefined, { timeout: 5000 });

    const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText('Enter new password'), 'strongpass');
    await user.type(screen.getByPlaceholderText('Confirm new password'), 'strongpass');
    await user.click(screen.getByRole('button', { name: 'Update Password' }));

    await screen.findByText('An unexpected error occurred', undefined, { timeout: 5000 });
  });
});
