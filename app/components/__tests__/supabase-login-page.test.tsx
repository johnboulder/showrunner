import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock react-router Navigate to observe redirects
jest.mock('react-router', () => {
  const actual = jest.requireActual('react-router');
  return {
    ...actual,
    Navigate: ({ to }: any) => <div data-testid="navigate" data-to={to} />,
  };
});

// Mocks for useAuth
const mockSignIn = jest.fn();
const mockSignUp = jest.fn();
const mockResetPassword = jest.fn();
let mockIsAuthenticated = false;

jest.mock('../../contexts/supabase-auth-context', () => ({
  useAuth: () => ({
    signIn: mockSignIn,
    signUp: mockSignUp,
    resetPassword: mockResetPassword,
    isAuthenticated: mockIsAuthenticated,
  }),
}));

let mockRole = { isProducer: true, isPerformer: false };
jest.mock('../../contexts/role-context', () => ({
  useRole: () => mockRole,
}));

import { SupabaseLoginPage } from '../supabase-login-page';

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => { resolve = res; });
  return { promise, resolve };
};

describe('SupabaseLoginPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIsAuthenticated = false;
    mockRole = { isProducer: true, isPerformer: false };
  });

  it('redirects to /shows/producing when already authenticated', () => {
    mockIsAuthenticated = true;
    render(<SupabaseLoginPage />);
    const nav = screen.getByTestId('navigate');
    expect(nav).toHaveAttribute('data-to', '/shows/producing');
  });

  it('redirects to /shows/performing when already authenticated as performer-only', () => {
    mockIsAuthenticated = true;
    mockRole = { isProducer: false, isPerformer: true };
    render(<SupabaseLoginPage />);
    const nav = screen.getByTestId('navigate');
    expect(nav).toHaveAttribute('data-to', '/shows/performing');
  });

  it('signs in successfully and shows loading state during submission', async () => {
    const deferred = createDeferred<{ error?: any }>();
    mockSignIn.mockImplementation(() => deferred.promise);

    render(<SupabaseLoginPage />);

    await userEvent.type(screen.getByPlaceholderText('Enter email'), 'user@example.com');
    await userEvent.type(screen.getByPlaceholderText('Enter password'), 'password123');

    const submit = screen.getByRole('button', { name: 'Sign In' });
    await userEvent.click(submit);

    // Loading state: label changes and button disabled
    const loadingBtn = await screen.findByRole('button', { name: 'Signing In...' });
    expect(loadingBtn).toBeDisabled();

    // Resolve sign in
    deferred.resolve({ error: undefined });

    await waitFor(() => expect(mockSignIn).toHaveBeenCalledWith('user@example.com', 'password123'));

    // Back to idle state
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign In' })).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows error when sign in fails', async () => {
    mockSignIn.mockImplementation(async () => ({ error: { message: 'Invalid credentials' } }));

    render(<SupabaseLoginPage />);

    await userEvent.type(screen.getByPlaceholderText('Enter email'), 'user@example.com');
    await userEvent.type(screen.getByPlaceholderText('Enter password'), 'wrongpass');

    await userEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
  });

  it('toggles to sign up and shows helper text; successful sign up shows success and resets back to sign in', async () => {
    mockSignUp.mockResolvedValueOnce({ error: undefined });

    render(<SupabaseLoginPage />);

    // Toggle to sign up
    const toggle = screen.getByRole('button', { name: "Don't have an account? Sign Up" });
    await userEvent.click(toggle);

    // Helper text and submit button label indicate sign up mode
    expect(screen.getByText('Password must be at least 6 characters long.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Account' })).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText('Enter email'), 'new@example.com');
    const passwordInput = screen.getByPlaceholderText('Enter password') as HTMLInputElement;
    await userEvent.type(passwordInput, 'newpass1');

    await userEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    // Success alert appears
    expect(await screen.findByRole('alert')).toHaveTextContent('Account created successfully! You can now sign in.');

    // Resets back to Sign In and clears password field
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument());
    expect(screen.getByRole('button', { name: "Don't have an account? Sign Up" })).toBeInTheDocument();
    expect((screen.getByPlaceholderText('Enter password') as HTMLInputElement).value).toBe('');
  });

  it('shows error when sign up fails', async () => {
    mockSignUp.mockResolvedValueOnce({ error: { message: 'Email already in use' } });

    render(<SupabaseLoginPage />);

    await userEvent.click(screen.getByRole('button', { name: "Don't have an account? Sign Up" }));

    await userEvent.type(screen.getByPlaceholderText('Enter email'), 'taken@example.com');
    await userEvent.type(screen.getByPlaceholderText('Enter password'), 'password123');

    await userEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    // Assert the specific error text to avoid ambiguity with any other alerts
    expect(await screen.findByText('Email already in use')).toBeInTheDocument();
  });

  it('opens password reset modal and sends reset email successfully', async () => {
    const deferred = createDeferred<{ error?: any }>();
    mockResetPassword.mockImplementation(() => deferred.promise);

    render(<SupabaseLoginPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Forgot Password?' }));

    // Modal open
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText('Enter your email address'), 'reset@example.com');

    // Click send and observe loading state
    const sendBtn = screen.getByRole('button', { name: 'Send Reset Email' });
    await userEvent.click(sendBtn);

    const sendingBtn = await screen.findByRole('button', { name: 'Sending...' });
    expect(sendingBtn).toBeDisabled();

    // Resolve reset
    deferred.resolve({ error: undefined });

    // Success alert and modal closed
    expect(await screen.findByRole('alert')).toHaveTextContent('Password reset email sent! Check your inbox for instructions.');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows error when password reset fails and keeps modal open', async () => {
    mockResetPassword.mockImplementation(async () => ({ error: { message: 'No account for that email' } }));

    render(<SupabaseLoginPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Forgot Password?' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    await userEvent.type(screen.getByPlaceholderText('Enter your email address'), 'nope@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send Reset Email' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No account for that email');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes reset modal when clicking Cancel', async () => {
    render(<SupabaseLoginPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Forgot Password?' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('disables toggle and forgot password while submitting sign in', async () => {
    const deferred = createDeferred<{ error?: any }>();
    mockSignIn.mockImplementation(() => deferred.promise);

    render(<SupabaseLoginPage />);

    await userEvent.type(screen.getByPlaceholderText('Enter email'), 'user@example.com');
    await userEvent.type(screen.getByPlaceholderText('Enter password'), 'password123');

    await userEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    // While loading (wait for state update)
    await waitFor(() => {
      expect(screen.getByRole('button', { name: "Don't have an account? Sign Up" })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Forgot Password?' })).toBeDisabled();
    });

    // Resolve sign in
    deferred.resolve({ error: undefined });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign In' })).toBeEnabled());
  });
});
