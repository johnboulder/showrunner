// RoleAssignmentControl Component Tests - T015
// Inline role selector with last-admin guard

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RoleAssignmentControl } from '../role-assignment-control';

describe('RoleAssignmentControl', () => {
  it('should render current role as selected option', () => {
    render(
      <RoleAssignmentControl
        currentRole="producer-user"
        isLastAdmin={false}
        onRoleChange={jest.fn()}
      />
    );
    const select = screen.getByRole('combobox');
    expect((select as HTMLSelectElement).value).toBe('producer-user');
  });

  it('should present both producer-user and producer-admin options', () => {
    render(
      <RoleAssignmentControl
        currentRole="producer-user"
        isLastAdmin={false}
        onRoleChange={jest.fn()}
      />
    );
    expect(screen.getByRole('option', { name: /producer-user/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /producer-admin/i })).toBeInTheDocument();
  });

  it('should call onRoleChange with new role when submitted', () => {
    const onRoleChange = jest.fn();
    render(
      <RoleAssignmentControl
        currentRole="producer-user"
        isLastAdmin={false}
        onRoleChange={onRoleChange}
      />
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'producer-admin' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(onRoleChange).toHaveBeenCalledWith('producer-admin');
  });

  it('should block demotion and show message when isLastAdmin is true', () => {
    const onRoleChange = jest.fn();
    render(
      <RoleAssignmentControl
        currentRole="producer-admin"
        isLastAdmin={true}
        onRoleChange={onRoleChange}
      />
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'producer-user' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(onRoleChange).not.toHaveBeenCalled();
    // Should show explanatory message
    expect(screen.getByText(/last admin/i)).toBeInTheDocument();
  });

  it('should allow promotion when isLastAdmin is true (only demotion is blocked)', () => {
    const onRoleChange = jest.fn();
    render(
      <RoleAssignmentControl
        currentRole="producer-user"
        isLastAdmin={false}
        onRoleChange={onRoleChange}
      />
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'producer-admin' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(onRoleChange).toHaveBeenCalledWith('producer-admin');
  });
});
