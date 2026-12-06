import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Container, Row, Col, Card, Button, Modal, Form, Alert, Spinner } from 'react-bootstrap';
import { FaTrash } from 'react-icons/fa';
import { ProtectedRoute } from '../../components/protected-route';
import { showsService, type Show } from '~/services/shows-service';
import { useOrg } from '~/contexts/org-context';

function ShowsProducing() {
  const [shows, setShows] = useState<Show[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newShowTitle, setNewShowTitle] = useState('');
  const [newShowDescription, setNewShowDescription] = useState('');
  const navigate = useNavigate();
  const { activeOrg } = useOrg();

  useEffect(() => {
    loadShows();
  }, [activeOrg?.id]);

  const loadShows = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await showsService.getShows(activeOrg?.id);
      if (error) {
        setError(error.message);
      } else {
        setShows(data || []);
      }
    } catch {
      setError('Failed to load shows');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim() || !activeOrg) return;

    try {
      setIsCreating(true);
      const { data, error } = await showsService.createShow({
        title: newShowTitle.trim(),
        description: newShowDescription.trim() || undefined,
        org_id: activeOrg.id,
      });

      if (error) {
        setError(error.message);
      } else {
        setShows([data!, ...shows]);
        setShowCreateModal(false);
        setNewShowTitle('');
        setNewShowDescription('');
        setError(null);
      }
    } catch {
      setError('Failed to create show');
    } finally {
      setIsCreating(false);
    }
  };

  const handleShowClick = (showId: string) => {
    navigate(`/shows/${showId}/manage`);
  };

  const handleDeleteShow = async (e: React.MouseEvent, show: Show) => {
    e.stopPropagation();
    if (!window.confirm(`Are you sure you want to delete "${show.title}"? This will also delete all scheduled dates and lineups.`)) {
      return;
    }
    try {
      const { error: deleteError } = await showsService.deleteShow(show.id);
      if (deleteError) {
        setError(deleteError.message || 'Failed to delete show');
        return;
      }
      setShows((prev) => prev.filter((s) => s.id !== show.id));
    } catch {
      setError('Failed to delete show');
    }
  };

  if (isLoading) {
    return (
      <ProtectedRoute>
        <Container className="mt-4 text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-2">Loading shows...</p>
        </Container>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Container className="mt-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h1>My Shows</h1>
          <Button
            variant="primary"
            onClick={() => setShowCreateModal(true)}
            size="lg"
          >
            + Create New Show
          </Button>
        </div>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)} dismissible>
            {error}
          </Alert>
        )}

        {shows.length === 0 ? (
          <div className="text-center py-5">
            <h3 className="text-muted mb-4">No shows created yet</h3>
            <p className="text-muted mb-4">
              Create your first show to start managing show instances and scheduling.
            </p>
          </div>
        ) : (
          <Row>
            {shows.map((show) => (
              <Col key={show.id} md={6} lg={4} className="mb-4">
                <Card
                  className="h-100 show-card"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleShowClick(show.id)}
                >
                  <Card.Body className="d-flex flex-column">
                    <Card.Title className="mb-3">{show.title}</Card.Title>
                    {show.description && (
                      <Card.Text className="text-muted flex-grow-1">
                        {show.description}
                      </Card.Text>
                    )}
                    <div className="mt-auto d-flex justify-content-between align-items-center">
                      <small className="text-muted">
                        Created: {new Date(show.created_at).toLocaleDateString()}
                      </small>
                      <Button
                        variant="outline-danger"
                        size="sm"
                        aria-label={`Delete ${show.title}`}
                        title={`Delete ${show.title}`}
                        onClick={(e) => handleDeleteShow(e, show)}
                        className="d-inline-flex align-items-center gap-1"
                      >
                        <FaTrash aria-hidden="true" />
                      </Button>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        )}

        {/* Create Show Modal */}
        <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Create New Show</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleCreateShow}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Show Title *</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="Enter show title"
                  value={newShowTitle}
                  onChange={(e) => setNewShowTitle(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Description (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Enter show description"
                  value={newShowDescription}
                  onChange={(e) => setNewShowDescription(e.target.value)}
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => setShowCreateModal(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                type="submit"
                disabled={isCreating || !newShowTitle.trim()}
              >
                {isCreating ? 'Creating...' : 'Create Show'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      </Container>
    </ProtectedRoute>
  );
}

export default ShowsProducing;
