import React from 'react';
import { Modal, Button } from 'react-bootstrap';
import type { OrgInvitation } from '~/types/org-types';

interface ManageInviteModalProps {
  invitation: OrgInvitation;
  isExpired: boolean;
  show: boolean;
  onResend: () => void;
  onRevoke: () => void;
  onClose: () => void;
}

export const ManageInviteModal: React.FC<ManageInviteModalProps> = ({
  invitation,
  isExpired,
  show,
  onResend,
  onRevoke,
  onClose,
}) => {
  const expiryDate = new Date(invitation.expires_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <Modal show={show} onHide={onClose}>
      <Modal.Header closeButton>
        <Modal.Title>Manage Invitation</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>
          <strong>Email:</strong> {invitation.invited_email}
        </p>
        <p>
          <strong>Expires:</strong>{' '}
          {isExpired ? (
            <span className="text-danger">
              {expiryDate} — <em>expired</em>
            </span>
          ) : (
            expiryDate
          )}
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose}>
          Close
        </Button>
        {!isExpired && (
          <Button variant="outline-danger" onClick={onRevoke}>
            Cancel Invitation
          </Button>
        )}
        <Button variant="primary" onClick={onResend}>
          Resend Invitation
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
