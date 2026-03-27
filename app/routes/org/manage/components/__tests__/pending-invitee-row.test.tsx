// PendingInviteeRow Component Tests - T014
// Renders a pending invitation row with email, status badge, and manage button

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { PendingInviteeRow } from '../pending-invitee-row';
import type { OrgInvitation } from '~/types/org-types';

const invitation: OrgInvitation = {
  id: 'inv-1',
  org_id: 'org-1',
  invited_by: 'user-admin',
  invited_email: 'pending@test.com',
  role: 'producer-user',
  token: 'abc123',
  status: 'pending',
  expires_at: '2099-12-31T00:00:00Z',
  created_at: '2024-01-01T00:00:00Z',
};

describe('PendingInviteeRow', () => {
  it('should render invited email', () => {
    render(<table><tbody><PendingInviteeRow invitation={invitation} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByText('pending@test.com')).toBeInTheDocument();
  });

  it('should render a "Pending" status badge', () => {
    render(<table><tbody><PendingInviteeRow invitation={invitation} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByText('Pending')).toBeInTheDocument();
  });

  it('should render a manage icon button', () => {
    render(<table><tbody><PendingInviteeRow invitation={invitation} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('should call onManage with invitation when manage button is clicked', () => {
    const onManage = jest.fn();
    render(<table><tbody><PendingInviteeRow invitation={invitation} onManage={onManage} /></tbody></table>);
    fireEvent.click(screen.getByRole('button'));
    expect(onManage).toHaveBeenCalledWith(invitation);
  });

  it('should NOT render a role badge', () => {
    render(<table><tbody><PendingInviteeRow invitation={invitation} onManage={jest.fn()} /></tbody></table>);
    expect(screen.queryByText('producer-user')).not.toBeInTheDocument();
    expect(screen.queryByText('producer-admin')).not.toBeInTheDocument();
  });
});
