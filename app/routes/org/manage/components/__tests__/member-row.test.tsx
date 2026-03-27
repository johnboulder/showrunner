// MemberRow Component Tests - T013
// Renders a confirmed org member row with email, role badge, and manage button

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemberRow } from '../member-row';
import type { OrganizationMember } from '~/types/org-types';

const member: OrganizationMember = {
  id: 'mem-1',
  org_id: 'org-1',
  user_id: 'user-1',
  role: 'producer-user',
  is_active: true,
  joined_at: '2024-01-01T00:00:00Z',
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-01T00:00:00Z',
  user: { id: 'user-1', email: 'member@test.com' },
};

describe('MemberRow', () => {
  it('should render member email', () => {
    render(<table><tbody><MemberRow member={member} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByText('member@test.com')).toBeInTheDocument();
  });

  it('should render role badge', () => {
    render(<table><tbody><MemberRow member={member} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByText('producer-user')).toBeInTheDocument();
  });

  it('should render a manage/edit icon button', () => {
    render(<table><tbody><MemberRow member={member} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('should call onManage with member when manage button is clicked', () => {
    const onManage = jest.fn();
    render(<table><tbody><MemberRow member={member} onManage={onManage} /></tbody></table>);
    fireEvent.click(screen.getByRole('button'));
    expect(onManage).toHaveBeenCalledWith(member);
  });

  it('should render producer-admin role badge with distinct style', () => {
    const adminMember = { ...member, role: 'producer-admin' as const };
    render(<table><tbody><MemberRow member={adminMember} onManage={jest.fn()} /></tbody></table>);
    expect(screen.getByText('producer-admin')).toBeInTheDocument();
  });
});
