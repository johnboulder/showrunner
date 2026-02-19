import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Row, Col, Button, Modal, Form, Alert, Spinner, Breadcrumb } from 'react-bootstrap';
import { ProtectedRoute } from '../../../components/protected-route';
import { showsService, type Show, type ShowInstance, type ShowInstancePerformer } from '~/services/shows-service';
import { performerService } from '~/services/performer-service';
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

  // Track performers and dirty state for each instance
  const [instancePerformers, setInstancePerformers] = useState<Record<string, ShowInstancePerformer[]>>({});
  const [dirtyInstances, setDirtyInstances] = useState<Set<string>>(new Set());
  const [savingInstances, setSavingInstances] = useState<Set<string>>(new Set());
  const [loadingPerformers, setLoadingPerformers] = useState<Record<string, boolean>>({});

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
        const loadedInstances = instancesResult.data || [];
        setInstances(loadedInstances);

        // Load performers for each instance
        await loadPerformersForInstances(loadedInstances);
      }
    } catch (err) {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadPerformersForInstances = async (instances: ShowInstance[]) => {
    const performersData: Record<string, ShowInstancePerformer[]> = {};

    for (const instance of instances) {
      setLoadingPerformers(prev => ({ ...prev, [instance.id]: true }));

      const { data, error } = await showsService.getShowInstancePerformers(instance.id);

      if (!error && data) {
        performersData[instance.id] = data;
      } else {
        performersData[instance.id] = [];
      }

      setLoadingPerformers(prev => ({ ...prev, [instance.id]: false }));
    }

    setInstancePerformers(performersData);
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
    // Clean up performers state
    setInstancePerformers(prev => {
      const newState = { ...prev };
      delete newState[instanceId];
      return newState;
    });
  };

  const handleInstanceListChange = (instanceId: string, items: string[]) => {
    // Get existing performers for this instance
    const existingPerformers = instancePerformers[instanceId] || [];

    // Map new items to performers, preserving existing data where possible
    const performers = items.map(name => {
      // Try to find an existing performer with this name
      const existing = existingPerformers.find(p =>
        (p.notes === name || p.performer_profile?.stage_name === name)
      );

      if (existing) {
        // Keep the existing performer data (preserves ID and performer_id)
        return existing;
      }

      // New performer - create temporary object
      return {
        id: '', // Temporary ID, will be replaced on save
        show_instance_id: instanceId,
        performer_id: '', // Will be set during save
        performance_role: undefined,
        booking_status: 'pending' as const,
        payment_currency: 'USD',
        payment_status: 'unpaid' as const,
        notes: name, // Store name in notes temporarily
        invited_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    });

    setInstancePerformers(prev => ({ ...prev, [instanceId]: performers }));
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
      const performers = instancePerformers[instanceId] || [];
      console.log('Saving performers:', performers);

      // Get current performers from database
      const { data: existingPerformers, error: fetchError } = await showsService.getShowInstancePerformers(instanceId);

      if (fetchError) {
        throw new Error(`Failed to fetch existing performers: ${fetchError.message}`);
      }

      console.log('Existing performers from DB:', existingPerformers);

      // Create sets of performer IDs for comparison
      const existingPerformerIds = new Set((existingPerformers || []).map(p => p.performer_id));
      const currentPerformerIds = new Set<string>();

      // Process each performer in the current list
      for (const performer of performers) {
        if (performer.notes && performer.notes.trim()) {
          const performerName = performer.notes.trim();

          // If this performer already has a valid performer_id, it exists in the DB
          if (performer.performer_id && performer.id) {
            console.log('Keeping existing performer:', performerName, performer.performer_id);
            currentPerformerIds.add(performer.performer_id);
            continue; // Skip - already exists
          }

          console.log('Processing new performer:', performerName);

          // Find or create performer profile by name
          const { data: performerProfile, error: performerError } = await performerService.findOrCreatePerformerByName(performerName);

          if (performerError) {
            console.error('Failed to find/create performer profile:', performerError);
            setError(`Failed to create performer profile for ${performerName}`);
            continue;
          }

          if (!performerProfile) {
            console.error('No performer profile returned');
            continue;
          }

          console.log('Found/created performer profile:', performerProfile);

          // Check if this performer is already linked to this show instance
          if (existingPerformerIds.has(performerProfile.id)) {
            console.log('Performer already linked to show instance:', performerName);
            currentPerformerIds.add(performerProfile.id);
            continue;
          }

          // Create a properly typed object with only valid fields
          const performerData = {
            show_instance_id: instanceId,
            performer_id: performerProfile.id, // Use the actual performer ID
            booking_status: 'pending' as const,
            payment_currency: 'USD',
            payment_status: 'unpaid' as const,
            notes: performerName, // Store the name in notes for reference
          };

          console.log('Sending performer data:', JSON.stringify(performerData, null, 2));

          const { data: addedPerformer, error: addError } = await showsService.addPerformerToShowInstance(performerData);

          if (addError) {
            console.error('Failed to add performer:', addError);
            console.error('Error details:', JSON.stringify(addError, null, 2));
          } else {
            console.log('Successfully added performer:', addedPerformer);
            currentPerformerIds.add(performerProfile.id);
          }
        }
      }

      // Delete performers that are no longer in the list
      for (const existingPerformer of (existingPerformers || [])) {
        if (!currentPerformerIds.has(existingPerformer.performer_id)) {
          console.log('Removing performer no longer in list:', existingPerformer.notes);
          const { error: deleteError } = await showsService.removePerformerFromShowInstance(existingPerformer.id);
          if (deleteError) {
            console.error('Failed to remove performer:', deleteError);
          }
        }
      }

      // Reload performers to get updated data
      const { data: updatedPerformers, error: reloadError } = await showsService.getShowInstancePerformers(instanceId);
      console.log('Reloaded performers from DB:', updatedPerformers);

      if (reloadError) {
        console.error('Failed to reload performers:', reloadError);
      }

      if (updatedPerformers) {
        setInstancePerformers(prev => ({ ...prev, [instanceId]: updatedPerformers }));
      }

      // Clear dirty state after successful save
      setDirtyInstances(prev => {
        const newSet = new Set(prev);
        newSet.delete(instanceId);
        return newSet;
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to save show instance';
      setError(errorMessage);
      console.error('Error saving performers:', err);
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
          <Breadcrumb.Item onClick={() => navigate('/shows')} style={{ cursor: 'pointer' }} data-testid="breadcrumb-shows">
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
            data-testid="create-instance-button"
          >
            + Create New Instance
          </Button>
        </div>

        {error && (
          <Alert variant="danger" onClose={() => setError(null)} dismissible data-testid="error-alert">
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
            {instances.map((instance) => {
              const performers = instancePerformers[instance.id] || [];
              const performerNames = performers.map(p =>
                p.notes || p.performer_profile?.stage_name || 'Unnamed Performer'
              );

              return (
                <Col key={instance.id} md={6} lg={4} className="mb-4">
                  <ShowInstanceCard
                    instance={instance}
                    listItems={performerNames}
                    onListItemsChange={(items) => handleInstanceListChange(instance.id, items)}
                    isDirty={dirtyInstances.has(instance.id)}
                    onDirtyChange={(isDirty) => handleInstanceDirtyChange(instance.id, isDirty)}
                    isSaving={savingInstances.has(instance.id)}
                    onSave={() => handleInstanceSave(instance.id)}
                    onDelete={handleInstanceDelete}
                  />
                </Col>
              );
            })}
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
                  data-testid="date-input"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Show Time *</Form.Label>
                <Form.Control
                  type="time"
                  value={newInstanceTime}
                  onChange={(e) => setNewInstanceTime(e.target.value)}
                  required
                  data-testid="time-input"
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
                  data-testid="notes-input"
                />
              </Form.Group>
            </Modal.Body>
            <Modal.Footer>
              <Button 
                variant="secondary" 
                onClick={() => setShowCreateModal(false)}
                disabled={isCreating}
                data-testid="cancel-button"
              >
                Cancel
              </Button>
              <Button 
                variant="primary" 
                type="submit"
                disabled={isCreating || !newInstanceDate || !newInstanceTime}
                data-testid="submit-instance-button"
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