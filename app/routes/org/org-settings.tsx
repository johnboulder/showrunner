import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { ProtectedRoute } from '../../components/protected-route';
import { useRole } from '../../contexts/role-context';
import { orgService } from '../../services/org-service';

export default function OrgSettings() {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const { isAdmin, orgMemberships } = useRole();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);

  const canManageOrg =
    isAdmin ||
    (!!orgId && orgMemberships.some((m) => m.orgId === orgId && m.role === 'producer-admin'));

  useEffect(() => {
    const load = async () => {
      if (!orgId) return;
      const { data, error: loadError } = await orgService.getOrganization(orgId);
      if (loadError || !data) {
        setError(loadError?.message ?? 'Not found');
        setIsLoading(false);
        return;
      }
      setName(data.name);
      setDescription(data.description ?? '');
      setIsLoading(false);
    };
    load();
  }, [orgId]);

  const handleSave = async () => {
    if (!orgId) return;
    setError(null);
    setSuccessMessage(null);
    const { error: updateError } = await orgService.updateOrganization(orgId, { name, description });
    if (updateError) {
      setError(updateError.message);
    } else {
      setSuccessMessage('Organization settings saved.');
    }
  };

  const handleArchive = async () => {
    if (!orgId) return;
    const { error: archiveError } = await orgService.archiveOrganization(orgId);
    if (archiveError) {
      setError(archiveError.message);
    } else {
      navigate('/shows');
    }
  };

  let content: React.ReactNode;
  if (isLoading) {
    content = <Container className="mt-4"><Spinner animation="border" /></Container>;
  } else if (error && !name) {
    content = <Container className="mt-4"><Alert variant="danger">{error}</Alert></Container>;
  } else {
    content = (
      <Container className="mt-4">
        <h2>Organization Settings</h2>
        {error && <Alert variant="danger">{error}</Alert>}
        {successMessage && <Alert variant="success">{successMessage}</Alert>}
        <Form>
          <Form.Group className="mb-3">
            <Form.Label>Name</Form.Label>
            <Form.Control value={name} onChange={e => setName(e.target.value)} />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control value={description} onChange={e => setDescription(e.target.value)} />
          </Form.Group>
          <Button variant="primary" onClick={handleSave}>Save</Button>
        </Form>

        <hr />

        {!showArchiveConfirm ? (
          <Button variant="outline-danger" onClick={() => setShowArchiveConfirm(true)}>
            Archive Organization
          </Button>
        ) : (
          <div>
            <p>Are you sure you want to archive this organization?</p>
            <Button variant="danger" className="me-2" onClick={handleArchive}>Confirm Archive</Button>
            <Button variant="secondary" onClick={() => setShowArchiveConfirm(false)}>Cancel</Button>
          </div>
        )}
      </Container>
    );
  }

  return (
    <ProtectedRoute
      customAccessCheck={() => canManageOrg}
      accessDeniedMessage="You don't have permission to access this organization's settings."
    >
      {content}
    </ProtectedRoute>
  );
}
