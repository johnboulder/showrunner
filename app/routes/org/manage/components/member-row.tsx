import React from 'react';
import { Badge, Button } from 'react-bootstrap';
import { FiSettings } from 'react-icons/fi';
import type { OrganizationMember } from '~/types/org-types';

interface MemberRowProps {
  member: OrganizationMember;
  onManage: (member: OrganizationMember) => void;
}

export const MemberRow: React.FC<MemberRowProps> = ({ member, onManage }) => {
  return (
    <tr>
      <td>{member.user?.email ?? member.user_id}</td>
      <td>
        <Badge bg={member.role === 'producer-admin' ? 'danger' : 'primary'}>
          {member.role}
        </Badge>
      </td>
      <td>
        <Button
          variant="outline-secondary"
          size="sm"
          aria-label={`Manage ${member.user?.email ?? member.user_id}`}
          onClick={() => onManage(member)}
        >
          <FiSettings />
        </Button>
      </td>
    </tr>
  );
};
