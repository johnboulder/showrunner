import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { orgService } from '../../services/org-service';

export default function OrgSettings() {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);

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
    const { error: updateError } = await orgService.updateOrganization(orgId, { name, description });
    if (updateError) {
      setError(updateError.message);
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

  if (isLoading) {
    return <Container className="mt-4"><Spinner animation="border" /></Container>;
  }

  if (error) {
    return <Container className="mt-4"><Alert variant="danger">{error}</Alert></Container>;
  }

  return (
    <Container className="mt-4">
      <h2>Organization Settings</h2>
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
