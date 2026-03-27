import React from 'react';
import { Table } from 'react-bootstrap';
import { MemberRow } from './member-row';
import { PendingInviteeRow } from './pending-invitee-row';
import type { OrganizationMember, OrgInvitation } from '~/types/org-types';

interface MemberListProps {
  members: OrganizationMember[];
  invitations: OrgInvitation[];
  currentUserId: string;
  onManageMember: (member: OrganizationMember) => void;
  onManageInvitation: (invitation: OrgInvitation) => void;
}

export const MemberList: React.FC<MemberListProps> = ({
  members,
  invitations,
  currentUserId,
  onManageMember,
  onManageInvitation,
}) => {
  const adminCount = members.filter(m => m.role === 'producer-admin').length;

  if (members.length === 0 && invitations.length === 0) {
    return (
      <Table bordered>
        <tbody>
          <tr>
            <td colSpan={3} className="text-center text-muted">
              No members or pending invitations found.
            </td>
          </tr>
        </tbody>
      </Table>
    );
  }

  return (
    <Table striped bordered hover>
      <thead>
        <tr>
          <th>Email</th>
          <th>Role</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {members.map(member => (
          <MemberRow
            key={member.id}
            member={member}
            onManage={onManageMember}
          />
        ))}
        {invitations.map(invitation => (
          <PendingInviteeRow
            key={invitation.id}
            invitation={invitation}
            onManage={onManageInvitation}
          />
        ))}
      </tbody>
    </Table>
  );
};
