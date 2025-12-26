import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Row, Col, Button, Modal, Form, Alert, Spinner, Breadcrumb } from 'react-bootstrap';
import { ProtectedRoute } from '../../../components/ProtectedRoute';
import { showsService, type Show, type ShowInstance } from '../../../services/showsService';
import { ShowInstanceCard } from './components/show-instance-card';

export const meta = () => {
  return [{ title: 'Manage Show - Showrunner' }, { name: 'description', content: 'Manage show instances' }];
};

function ManageShow() {
  const { showId } = useParams<{ showId: string }>();
  const navigate = useNavigate();
  
  const [show, setShow] = useState<Show | null>(null);
  const [instances, setInstances] = useState<ShowInstance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newInstanceDate, setNewInstanceDate] = useState('');
  const [newInstanceTime, setNewInstanceTime] = useState('');
  const [newInstanceNotes, setNewInstanceNotes] = useState('');

  // Track list items and dirty state for each instance
  const [instanceListItems, setInstanceListItems] = useState<Record<string, string[]>>({});
  const [dirtyInstances, setDirtyInstances] = useState<Set<string>>(new Set());
  const [savingInstances, setSavingInstances] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (showId) {
      loadShowAndInstances();
    }
  }, [showId]);

  const loadShowAndInstances = async () => {
    if (!showId) return;
    
    try {
      setIsLoading(true);
      
      // Load show details and instances in parallel
      const [showResult, instancesResult] = await Promise.all([
        showsService.getShows(), // We'll filter for the specific show
        showsService.getShowInstances(showId)
      ]);

      if (showResult.error) {
        setError(showResult.error.message);
      } else {
        const currentShow = showResult.data?.find((s: Show) => s.id === showId);
        if (!currentShow) {
          setError('Show not found');
          return;
        }
        setShow(currentShow);
      }

      if (instancesResult.error) {
        setError(instancesResult.error.message);
      } else {
        setInstances(instancesResult.data || []);
      }
    } catch (err) {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstanceDate || !newInstanceTime || !showId) return;

    try {
      setIsCreating(true);
      
      // Combine date and time into ISO string
      const showDateTime = new Date(`${newInstanceDate}T${newInstanceTime}`).toISOString();
      
      const { data, error } = await showsService.createShowInstance({
        show_id: showId,
        show_date: showDateTime,
        notes: newInstanceNotes.trim() || undefined,
      });

      if (error) {
        setError(error.message);
      } else {
        setInstances([...instances, data!].sort((a, b) => 
          new Date(a.show_date).getTime() - new Date(b.show_date).getTime()
        ));
        setShowCreateModal(false);
        setNewInstanceDate('');
        setNewInstanceTime('');
        setNewInstanceNotes('');
        setError(null);
      }
    } catch (err) {
      setError('Failed to create show instance');
    } finally {
      setIsCreating(false);
    }
  };

  const handleInstanceDelete = (instanceId: string) => {
    // Remove the deleted instance from the state
    setInstances(instances.filter(instance => instance.id !== instanceId));
  };

  const handleInstanceListChange = (instanceId: string, items: string[]) => {
    setInstanceListItems(prev => ({ ...prev, [instanceId]: items }));
  };

  const handleInstanceDirtyChange = (instanceId: string, isDirty: boolean) => {
    setDirtyInstances(prev => {
      const newSet = new Set(prev);
      if (isDirty) {
        newSet.add(instanceId);
      } else {
        newSet.delete(instanceId);
      }
      return newSet;
    });
  };

  const handleInstanceSave = async (instanceId: string) => {
    setSavingInstances(prev => new Set(prev).add(instanceId));

    try {
      // TODO: Implement actual save logic to update the show instance with list items
      // For now, just simulate a save
      await new Promise(resolve => setTimeout(resolve, 500));

      // Clear dirty state after successful save
      setDirtyInstances(prev => {
        const newSet = new Set(prev);
        newSet.delete(instanceId);
        return newSet;
      });
    } catch (err) {
      setError('Failed to save show instance');
    } finally {
      setSavingInstances(prev => {
        const newSet = new Set(prev);
        newSet.delete(instanceId);
        return newSet;
      });
    }
  };


  if (isLoading) {
    return (
      <ProtectedRoute>
        <Container className="mt-4 text-center">
          <Spinner animation="border" role="status" />
          <p className="mt-2">Loading show...</p>
        </Container>
      </ProtectedRoute>
    );
  }

  if (!show) {
    return (
      <ProtectedRoute>
        <Container className="mt-4">
          <Alert variant="warning">
            Show not found. <Button variant="link" onClick={() => navigate('/shows')}>Back to Shows</Button>
          </Alert>
        </Container>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Container className="mt-4">
        {/* Breadcrumb Navigation */}
        <Breadcrumb>
          <Breadcrumb.Item onClick={() => navigate('/shows')} style={{ cursor: 'pointer' }}>
            Shows
          </Breadcrumb.Item>
          <Breadcrumb.Item active>{show.title}</Breadcrumb.Item>
        </Breadcrumb>

        <div className="d-flex justify-content-between align-items-center mb-4">
          <div>
            <h1>{show.title}</h1>
            {show.description && <p className="text-muted">{show.description}</p>}
          </div>
          <Button 
            variant="primary" 
            onClick={() => setShowCreateModal(true)}
            size="lg"
          >
            + Create New Instance
          </Button>
        </div>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)} dismissible>
            {error}
          </Alert>
        )}

        {instances.length === 0 ? (
          <div className="text-center py-5">
            <h3 className="text-muted mb-4">No show instances scheduled yet</h3>
            <p className="text-muted mb-4">
              Create your first show instance to start scheduling performances.
            </p>
          </div>
        ) : (
          <Row>
            {instances.map((instance) => (
              <Col key={instance.id} md={6} lg={4} className="mb-4">
                <ShowInstanceCard
                  instance={instance}
                  listItems={instanceListItems[instance.id] || []}
                  onListItemsChange={(items) => handleInstanceListChange(instance.id, items)}
                  isDirty={dirtyInstances.has(instance.id)}
                  onDirtyChange={(isDirty) => handleInstanceDirtyChange(instance.id, isDirty)}
                  isSaving={savingInstances.has(instance.id)}
                  onSave={() => handleInstanceSave(instance.id)}
                  onDelete={handleInstanceDelete}
                />
              </Col>
            ))}
          </Row>
        )}

        {/* Create Instance Modal */}
        <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>Create New Show Instance</Modal.Title>
          </Modal.Header>
          <Form onSubmit={handleCreateInstance}>
            <Modal.Body>
              <Form.Group className="mb-3">
                <Form.Label>Show Date *</Form.Label>
                <Form.Control
                  type="date"
                  value={newInstanceDate}
                  onChange={(e) => setNewInstanceDate(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Show Time *</Form.Label>
                <Form.Control
                  type="time"
                  value={newInstanceTime}
                  onChange={(e) => setNewInstanceTime(e.target.value)}
                  required
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Notes (Optional)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  placeholder="Enter any notes for this show instance"
                  value={newInstanceNotes}
                  onChange={(e) => setNewInstanceNotes(e.target.value)}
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
                disabled={isCreating || !newInstanceDate || !newInstanceTime}
              >
                {isCreating ? 'Creating...' : 'Create Instance'}
              </Button>
            </Modal.Footer>
          </Form>
        </Modal>
      </Container>
    </ProtectedRoute>
  );
}

export default ManageShow;