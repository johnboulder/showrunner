import React, { useState } from 'react';
import { Modal, Button, Form, Alert, ListGroup, Badge } from 'react-bootstrap';
import { FaTrash, FaShareAlt } from 'react-icons/fa';
import type { ShowShare, ShareableUser } from '~/services/shows-service';

export interface ShowShareModalProps {
  open: boolean;
  showTitle: string;
  shares: ShowShare[];
  shareableUsers: ShareableUser[];
  isLoading?: boolean;
  onClose: () => void;
  onShareByEmail: (email: string, role: 'admin' | 'editor' | 'viewer') => Promise<void> | void;
  onUpdateRole: (shareId: string, role: 'admin' | 'editor' | 'viewer') => Promise<void> | void;
  onRemoveShare: (shareId: string) => Promise<void> | void;
}

export function ShowShareModal({
  open,
  showTitle,
  shares,
  shareableUsers,
  isLoading = false,
  onClose,
  onShareByEmail,
  onUpdateRole,
  onRemoveShare,
}: ShowShareModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'editor' | 'viewer'>('editor');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const existingEmails = new Set(shares.map((s) => s.email.toLowerCase()));
  const suggestions = shareableUsers.filter((u) => !existingEmails.has(u.email.toLowerCase()));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter an email address to share with.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      await onShareByEmail(trimmed, role);
      setEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to share show');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal show={open} onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2">
          <FaShareAlt aria-hidden="true" /> Share &ldquo;{showTitle}&rdquo;
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && (
          <Alert variant="danger" role="alert" onClose={() => setError(null)} dismissible className="py-2 small">
            {error}
          </Alert>
        )}

        <Form onSubmit={handleSubmit} className="mb-4">
          <Form.Label className="fw-semibold">Add Collaborator</Form.Label>
          <div className="d-flex gap-2 flex-wrap">
            <Form.Control
              type="email"
              placeholder="producer@example.com"
              aria-label="Collaborator email"
              list="shareable-org-users-list"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-grow-1"
              style={{ minWidth: '200px' }}
            />
            <datalist id="shareable-org-users-list">
              {suggestions.map((u) => (
                <option key={u.user_id} value={u.email} />
              ))}
            </datalist>

            <Form.Select
              aria-label="Collaborator role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'admin' | 'editor' | 'viewer')}
              style={{ width: 'auto', minWidth: '130px' }}
            >
              <option value="editor">Editor</option>
              <option value="admin">Admin</option>
              <option value="viewer">Viewer</option>
            </Form.Select>

            <Button type="submit" variant="primary" disabled={isSubmitting || isLoading}>
              {isSubmitting ? 'Sharing...' : 'Share'}
            </Button>
          </div>
          <Form.Text className="text-muted">
            <strong>Admin</strong>: full manage + sharing &amp; archive.{' '}
            <strong>Editor</strong>: edit lineups, dates &amp; settings.{' '}
            <strong>Viewer</strong>: read-only + copy booking messages.
          </Form.Text>
        </Form>

        {suggestions.length > 0 && (
          <div className="mb-3">
            <div className="small text-muted mb-1">Organization members:</div>
            <div className="d-flex flex-wrap gap-1">
              {suggestions.map((u) => (
                <Button
                  key={u.user_id}
                  size="sm"
                  variant="outline-secondary"
                  onClick={() => setEmail(u.email)}
                >
                  {u.email} <Badge bg="light" text="dark">{u.org_role}</Badge>
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="fw-semibold mb-2">People with access ({shares.length})</div>
        {shares.length === 0 ? (
          <div className="text-muted small py-2">Only the show creator and org admins have access.</div>
        ) : (
          <ListGroup>
            {shares.map((share) => (
              <ListGroup.Item
                key={share.id}
                className="d-flex justify-content-between align-items-center gap-2 flex-wrap"
              >
                <span className="fw-medium">{share.email}</span>
                <div className="d-flex align-items-center gap-2">
                  <Form.Select
                    size="sm"
                    aria-label={`Role for ${share.email}`}
                    value={share.role}
                    onChange={(e) =>
                      void onUpdateRole(share.id, e.target.value as 'admin' | 'editor' | 'viewer')
                    }
                    style={{ width: 'auto' }}
                  >
                    <option value="admin">Admin</option>
                    <option value="editor">Editor</option>
                    <option value="viewer">Viewer</option>
                  </Form.Select>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    aria-label={`Remove access for ${share.email}`}
                    title={`Remove access for ${share.email}`}
                    onClick={() => void onRemoveShare(share.id)}
                  >
                    <FaTrash aria-hidden="true" />
                  </Button>
                </div>
              </ListGroup.Item>
            ))}
          </ListGroup>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
