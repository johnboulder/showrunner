// AddUserForm Component Tests - T028
// Bootstrap form for adding a user by email (invite or direct add)

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AddUserForm } from '../add-user-form';

describe('AddUserForm', () => {
  it('should render email input and submit button', () => {
    render(<AddUserForm onSubmit={jest.fn()} />);
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add|invite|submit/i })).toBeInTheDocument();
  });

  it('should reject empty email on submit', () => {
    const onSubmit = jest.fn();
    render(<AddUserForm onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: /add|invite|submit/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should reject invalid email format on submit', () => {
    const onSubmit = jest.fn();
    render(<AddUserForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'not-an-email' } });
    fireEvent.click(screen.getByRole('button', { name: /add|invite|submit/i }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('should call onSubmit with valid email', () => {
    const onSubmit = jest.fn();
    render(<AddUserForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /add|invite|submit/i }));
    expect(onSubmit).toHaveBeenCalledWith('user@example.com');
  });

  it('should render feedback prop as inline message', () => {
    render(<AddUserForm onSubmit={jest.fn()} feedback="Invitation sent!" />);
    expect(screen.getByText('Invitation sent!')).toBeInTheDocument();
  });

  it('should clear input after successful submission (no error in feedback)', () => {
    const onSubmit = jest.fn();
    const { rerender } = render(<AddUserForm onSubmit={onSubmit} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'user@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /add|invite|submit/i }));
    // Simulate successful feedback
    rerender(<AddUserForm onSubmit={onSubmit} feedback="Member added!" />);
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('');
  });
});
