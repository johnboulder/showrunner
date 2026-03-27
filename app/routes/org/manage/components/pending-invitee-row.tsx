import React from 'react';
import { Badge, Button } from 'react-bootstrap';
import { FiSettings } from 'react-icons/fi';
import type { OrgInvitation } from '~/types/org-types';

interface PendingInviteeRowProps {
  invitation: OrgInvitation;
  onManage: (invitation: OrgInvitation) => void;
}

export const PendingInviteeRow: React.FC<PendingInviteeRowProps> = ({ invitation, onManage }) => {
  return (
    <tr>
      <td>{invitation.invited_email}</td>
      <td>
        <Badge bg="warning" text="dark">
          Pending
        </Badge>
      </td>
      <td>
        <Button
          variant="outline-secondary"
          size="sm"
          aria-label={`Manage invitation for ${invitation.invited_email}`}
          onClick={() => onManage(invitation)}
        >
          <FiSettings />
        </Button>
      </td>
    </tr>
  );
};
