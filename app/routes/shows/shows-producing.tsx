import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Container, Row, Col, Card, Button, Modal, Form, Alert, Spinner, Nav, Badge } from 'react-bootstrap';
import { FaArchive, FaUndo, FaTrash } from 'react-icons/fa';
import { ProtectedRoute } from '../../components/protected-route';
import { showsService, getShowPermissions, type Show, type ShowRole } from '~/services/shows-service';
import { useOrg } from '~/contexts/org-context';
import { useAuth } from '../../contexts/supabase-auth-context';
import { useRole } from '../../contexts/role-context';

function ShowsProducing() {
  const [shows, setShows] = useState<Show[]>([]);
  const [archivedShows, setArchivedShows] = useState<Show[]>([]);
  const [shareRoles, setShareRoles] = useState<Record<string, ShowRole>>({});
  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newShowTitle, setNewShowTitle] = useState('');
  const [newShowDescription, setNewShowDescription] = useState('');
  const navigate = useNavigate();
  const { activeOrg } = useOrg();
  const { user } = useAuth();
  const { isAdmin, isProducer, isModerator } = useRole();

  useEffect(() => {
    loadShows();
  }, [activeOrg?.id, viewMode]);

  const resolveShareRoles = async (list: Show[]) => {
    if (!user?.id || isAdmin) return;
    const nonOwned = list.filter((s) => s.created_by && s.created_by !== user.id);
    if (nonOwned.length === 0) return;
    const entries = await Promise.all(
      nonOwned.map(async (s) => {
        try {
          const res = await showsService.getShowShares?.(s.id);
          const match = res?.data?.find((sh) => sh.user_id === user.id);
          return [s.id, match?.role ?? 'viewer'] as const;
        } catch {
          return [s.id, 'viewer'] as const;
        }
      })
    );
    setShareRoles((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
  };

  const getRoleForShow = (show: Show): ShowRole => {
    if (isAdmin || !show.created_by || show.created_by === user?.id) return 'owner';
    return shareRoles[show.id] ?? 'viewer';
  };

  const loadShows = async () => {
    try {
      setIsLoading(true);
      if (viewMode === 'archived') {
        const { data, error } = await showsService.getShows(activeOrg?.id, { archivedOnly: true });
        if (error) {
          setError(error.message);
        } else {
          const list = data || [];
          setArchivedShows(list);
          await resolveShareRoles(list);
        }
      } else {
        const { data, error } = await showsService.getShows(activeOrg?.id);
        if (error) {
          setError(error.message);
        } else {
          const list = data || [];
          setShows(list);
          await resolveShareRoles(list);
        }
      }
    } catch {
      setError('Failed to load shows');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim()) return;
    if (!activeOrg) {
      setError('No active organization found for your account. Please refresh or contact support.');
      setShowCreateModal(false);
      return;
    }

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

  const handleArchiveShow = async (e: React.MouseEvent, show: Show) => {
    e.stopPropagation();
    if (
      !window.confirm(
        `Archive "${show.title}"? You can restore or permanently delete it from Archived Shows.`
      )
    ) {
      return;
    }
    try {
      const { error: archiveError } = await showsService.archiveShow(show.id);
      if (archiveError) {
        setError(archiveError.message || 'Failed to archive show');
        return;
      }
      setShows((prev) => prev.filter((s) => s.id !== show.id));
    } catch {
      setError('Failed to archive show');
    }
  };

  const handleRestoreShow = async (e: React.MouseEvent, show: Show) => {
    e.stopPropagation();
    try {
      const { error: restoreError } = await showsService.unarchiveShow(show.id);
      if (restoreError) {
        setError(restoreError.message || 'Failed to restore show');
        return;
      }
      setArchivedShows((prev) => prev.filter((s) => s.id !== show.id));
    } catch {
      setError('Failed to restore show');
    }
  };

  const handlePermanentDeleteShow = async (e: React.MouseEvent, show: Show) => {
    e.stopPropagation();
    if (
      !window.confirm(
        `Permanently delete "${show.title}"? This will also delete all scheduled dates and lineups and cannot be undone.`
      )
    ) {
      return;
    }
    try {
      const { error: deleteError } = await showsService.deleteShow(show.id);
      if (deleteError) {
        setError(deleteError.message || 'Failed to delete show');
        return;
      }
      setArchivedShows((prev) => prev.filter((s) => s.id !== show.id));
    } catch {
      setError('Failed to delete show');
    }
  };

  if (isLoading) {
    return (
      <ProtectedRoute
        customAccessCheck={() => isProducer || isAdmin || isModerator}
        accessDeniedMessage="Only producers and administrators can access producing shows."
      >
        <Container className="mt-4 text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-2">Loading shows...</p>
        </Container>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute
      customAccessCheck={() => isProducer || isAdmin || isModerator}
      accessDeniedMessage="Only producers and administrators can access producing shows."
    >
      <Container className="mt-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h1>My Shows</h1>
          {viewMode === 'active' && (
            <Button
              variant="primary"
              onClick={() => setShowCreateModal(true)}
              size="lg"
            >
              + Create New Show
            </Button>
          )}
        </div>

        <Nav
          variant="tabs"
          activeKey={viewMode}
          onSelect={(k) => setViewMode((k as 'active' | 'archived') || 'active')}
          className="mb-4"
        >
          <Nav.Item>
            <Nav.Link eventKey="active">Active Shows</Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="archived">Archived Shows</Nav.Link>
          </Nav.Item>
        </Nav>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)} dismissible>
            {error}
          </Alert>
        )}

        {viewMode === 'archived' ? (
          archivedShows.length === 0 ? (
            <div className="text-center py-5">
              <h3 className="text-muted mb-2">No archived shows</h3>
              <p className="text-muted mb-0">
                Archived shows appear here and can be restored or permanently deleted.
              </p>
            </div>
          ) : (
            <Row>
              {archivedShows.map((show) => {
                const perms = getShowPermissions(getRoleForShow(show));
                const isShared = Boolean(user?.id && show.created_by && show.created_by !== user.id);
                return (
                <Col key={show.id} md={6} lg={4} className="mb-4">
                  <Card className="h-100 show-card">
                    <Card.Body className="d-flex flex-column">
                      <Card.Title className="mb-3 d-flex align-items-center justify-content-between gap-2">
                        <span>{show.title}</span>
                        {isShared && <Badge bg="info">Shared</Badge>}
                      </Card.Title>
                      {show.description && (
                        <Card.Text className="text-muted flex-grow-1">
                          {show.description}
                        </Card.Text>
                      )}
                      <div className="mt-auto d-flex justify-content-between align-items-center gap-2">
                        <small className="text-muted">
                          Archived:{' '}
                          {show.archived_at
                            ? new Date(show.archived_at).toLocaleDateString()
                            : new Date(show.updated_at).toLocaleDateString()}
                        </small>
                        {perms.canArchiveOrDelete && (
                          <div className="d-flex gap-2">
                            <Button
                              variant="outline-success"
                              size="sm"
                              aria-label={`Restore ${show.title}`}
                              title={`Restore ${show.title}`}
                              onClick={(e) => handleRestoreShow(e, show)}
                              className="d-inline-flex align-items-center gap-1"
                            >
                              <FaUndo aria-hidden="true" /> Restore
                            </Button>
                            <Button
                              variant="outline-danger"
                              size="sm"
                              aria-label={`Delete ${show.title}`}
                              title={`Delete ${show.title}`}
                              onClick={(e) => handlePermanentDeleteShow(e, show)}
                              className="d-inline-flex align-items-center gap-1"
                            >
                              <FaTrash aria-hidden="true" /> Delete
                            </Button>
                          </div>
                        )}
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
                );
              })}
            </Row>
          )
        ) : shows.length === 0 ? (
          <div className="text-center py-5">
            <h3 className="text-muted mb-4">No shows created yet</h3>
            <p className="text-muted mb-4">
              Create your first show to start managing show instances and scheduling.
            </p>
          </div>
        ) : (
          <Row>
            {shows.map((show) => {
              const perms = getShowPermissions(getRoleForShow(show));
              const isShared = Boolean(user?.id && show.created_by && show.created_by !== user.id);
              return (
              <Col key={show.id} md={6} lg={4} className="mb-4">
                <Card
                  className="h-100 show-card"
                  style={{ cursor: 'pointer' }}
                  onClick={() => handleShowClick(show.id)}
                >
                  <Card.Body className="d-flex flex-column">
                    <Card.Title className="mb-3 d-flex align-items-center justify-content-between gap-2">
                      <span>{show.title}</span>
                      {isShared && <Badge bg="info">Shared</Badge>}
                    </Card.Title>
                    {show.description && (
                      <Card.Text className="text-muted flex-grow-1">
                        {show.description}
                      </Card.Text>
                    )}
                    <div className="mt-auto d-flex justify-content-between align-items-center">
                      <small className="text-muted">
                        Created: {new Date(show.created_at).toLocaleDateString()}
                      </small>
                      {perms.canArchiveOrDelete && (
                        <Button
                          variant="outline-warning"
                          size="sm"
                          aria-label={`Archive ${show.title}`}
                          title={`Archive ${show.title}`}
                          onClick={(e) => handleArchiveShow(e, show)}
                          className="d-inline-flex align-items-center gap-1"
                        >
                          <FaArchive aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </Card.Body>
                </Card>
              </Col>
              );
            })}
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
