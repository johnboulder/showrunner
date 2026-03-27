// ManageInviteModal Component Tests - T016
// Bootstrap modal for resending or cancelling a pending invitation

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ManageInviteModal } from '../manage-invite-modal';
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

const expiredInvitation: OrgInvitation = {
  ...invitation,
  expires_at: '2020-01-01T00:00:00Z',
};

describe('ManageInviteModal', () => {
  it('should render invited email', () => {
    render(
      <ManageInviteModal
        invitation={invitation}
        isExpired={false}
        show={true}
        onResend={jest.fn()}
        onRevoke={jest.fn()}
        onClose={jest.fn()}
      />
    );
    expect(screen.getByText('pending@test.com')).toBeInTheDocument();
  });

  it('should render formatted expiry date', () => {
    render(
      <ManageInviteModal
        invitation={invitation}
        isExpired={false}
        show={true}
        onResend={jest.fn()}
        onRevoke={jest.fn()}
        onClose={jest.fn()}
      />
    );
    // Should show some date text (year 2099)
    expect(screen.getByText(/2099/)).toBeInTheDocument();
  });

  it('should call onResend when Resend Invitation button is clicked', () => {
    const onResend = jest.fn();
    render(
      <ManageInviteModal
        invitation={invitation}
        isExpired={false}
        show={true}
        onResend={onResend}
        onRevoke={jest.fn()}
        onClose={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /resend invitation/i }));
    expect(onResend).toHaveBeenCalled();
  });

  it('should call onRevoke when Cancel Invitation button is clicked', () => {
    const onRevoke = jest.fn();
    render(
      <ManageInviteModal
        invitation={invitation}
        isExpired={false}
        show={true}
        onResend={jest.fn()}
        onRevoke={onRevoke}
        onClose={jest.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /cancel invitation/i }));
    expect(onRevoke).toHaveBeenCalled();
  });

  it('should hide Cancel Invitation button when invitation is expired', () => {
    render(
      <ManageInviteModal
        invitation={expiredInvitation}
        isExpired={true}
        show={true}
        onResend={jest.fn()}
        onRevoke={jest.fn()}
        onClose={jest.fn()}
      />
    );
    expect(screen.queryByRole('button', { name: /cancel invitation/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /resend invitation/i })).toBeInTheDocument();
  });

  it('should show expiry in expired state when isExpired is true', () => {
    render(
      <ManageInviteModal
        invitation={expiredInvitation}
        isExpired={true}
        show={true}
        onResend={jest.fn()}
        onRevoke={jest.fn()}
        onClose={jest.fn()}
      />
    );
    // Expired state should be visually apparent (look for "expired" text or class)
    expect(screen.getByText(/expired/i)).toBeInTheDocument();
  });
});
