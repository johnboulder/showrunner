import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Row, Col, Button, Modal, Form, Alert, Spinner, Breadcrumb } from 'react-bootstrap';
import { ProtectedRoute } from '../../../components/protected-route';
import { showsService, type Show, type ShowInstance, type ShowInstancePerformer } from '~/services/shows-service';
import { performerService } from '~/services/performer-service';
import { contactLogService, type PerformerContactSummary } from '~/services/contact-log-service';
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
  const [savedInstancePerformers, setSavedInstancePerformers] = useState<Record<string, ShowInstancePerformer[]>>({}); // For rollback on error
  const [dirtyInstances, setDirtyInstances] = useState<Set<string>>(new Set());
  const [savingInstances, setSavingInstances] = useState<Set<string>>(new Set());

  // Track performance times for each instance (parallel array to instancePerformers)
  const [instanceTimes, setInstanceTimes] = useState<Record<string, string[]>>({});

  // Track contact summaries for each instance
  const [instanceContactSummaries, setInstanceContactSummaries] = useState<Record<string, PerformerContactSummary[]>>({});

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
    } catch {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  };

  const loadPerformersForInstances = async (instances: ShowInstance[]) => {
    const performersData: Record<string, ShowInstancePerformer[]> = {};
    const contactData: Record<string, PerformerContactSummary[]> = {};

    for (const instance of instances) {
      const [performerResult, contactResult] = await Promise.all([
        showsService.getShowInstancePerformers(instance.id),
        contactLogService.getContactSummaries(instance.id),
      ]);

      performersData[instance.id] = (!performerResult.error && performerResult.data) ? performerResult.data : [];
      contactData[instance.id] = (!contactResult.error && contactResult.data) ? contactResult.data : [];
    }

    setInstancePerformers(performersData);
    setSavedInstancePerformers(performersData); // Store saved state for rollback
    setInstanceContactSummaries(contactData);

    // Initialize times from loaded performer data
    const timesData: Record<string, string[]> = {};
    for (const [instanceId, performers] of Object.entries(performersData)) {
      timesData[instanceId] = performers.map(p => p.performance_time ?? '8m');
    }
    setInstanceTimes(timesData);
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
    } catch {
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
    // Position is determined by array index
    const performers = items.map((name, index) => {
      // Try to find an existing performer with this name
      const existing = existingPerformers.find(p =>
        p.performer_profile?.stage_name === name
      );

      if (existing) {
        // Keep the existing performer data but update position
        return {
          ...existing,
          position: index,
        };
      }

      // New performer - create temporary object with name stored temporarily
      // The name will be used to find/create a performer profile on save
      return {
        id: '', // Temporary ID, will be replaced on save
        show_instance_id: instanceId,
        performer_id: '', // Will be set during save
        position: index, // Set position based on order in list
        performance_role: undefined,
        booking_status: 'pending' as const,
        payment_currency: 'USD',
        payment_status: 'unpaid' as const,
        performance_time: '8m', // Default time for new performers
        notes: undefined,
        invited_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        // Store the name temporarily in a custom field for save processing
        _tempName: name,
      } as any; // Use 'as any' because _tempName is not in the interface
    });

    setInstancePerformers(prev => ({ ...prev, [instanceId]: performers }));

    // Update instanceTimes to stay in sync with the new performer list
    const currentTimes = instanceTimes[instanceId] || [];
    const newTimes = items.map((name, _index) => {
      const existing = existingPerformers.find(p => p.performer_profile?.stage_name === name);
      if (existing) {
        // Keep previous time for existing performers
        const prevIndex = existingPerformers.indexOf(existing);
        return currentTimes[prevIndex] ?? existing.performance_time ?? '8m';
      }
      return '8m'; // Default time for new performers
    });
    setInstanceTimes(prev => ({ ...prev, [instanceId]: newTimes }));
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

  const handleInstanceTimesChange = (instanceId: string, times: string[]) => {
    setInstanceTimes(prev => ({ ...prev, [instanceId]: times }));
    handleInstanceDirtyChange(instanceId, true);
  };

  const handleDiscard = (instanceId: string) => {
    // Revert performers to last saved state
    const saved = savedInstancePerformers[instanceId] ?? [];
    setInstancePerformers(prev => ({ ...prev, [instanceId]: saved }));
    // Revert times to match saved performers
    const savedTimes = saved.map(p => p.performance_time ?? '8m');
    setInstanceTimes(prev => ({ ...prev, [instanceId]: savedTimes }));
    // Clear dirty state
    setDirtyInstances(prev => {
      const newSet = new Set(prev);
      newSet.delete(instanceId);
      return newSet;
    });
  };

  const handleInstanceSave = async (instanceId: string) => {
    setSavingInstances(prev => new Set(prev).add(instanceId));

    try {
      const performers = instancePerformers[instanceId] || [];
      console.log('Saving performers:', performers);

      // Filter out performers with empty names (unsaved/incomplete entries)
      // Validate and normalize names
      const validPerformers = performers.filter(p => {
        const name = (p as any)._tempName || p.performer_profile?.stage_name;
        return name && name.trim().length > 0;
      });

      // Validate that we don't have empty names
      const hasEmptyNames = performers.some(p => {
        const name = (p as any)._tempName || p.performer_profile?.stage_name;
        return !name || name.trim().length === 0;
      });

      if (hasEmptyNames) {
        setError('Performer names cannot be empty. Please remove empty entries or add names.');
        setSavingInstances(prev => {
          const newSet = new Set(prev);
          newSet.delete(instanceId);
          return newSet;
        });
        return;
      }

      // Get current performers from database
      const { data: existingPerformers, error: fetchError } = await showsService.getShowInstancePerformers(instanceId);

      if (fetchError) {
        throw new Error(`Failed to fetch existing performers: ${fetchError.message}`);
      }

      console.log('Existing performers from DB:', existingPerformers);

      // Create map of existing performers by performer_id for easy lookup
      const existingPerformerMap = new Map(
        (existingPerformers || []).map(p => [p.performer_id, p])
      );
      const currentPerformerIds = new Set<string>();

      // Process each valid performer in the current list with position
      let hadPerformerError = false;
      for (let position = 0; position < validPerformers.length; position++) {
        const performer = validPerformers[position];
        // Get performer name from temporary field or from existing profile
        const performerName = (performer as any)._tempName || performer.performer_profile?.stage_name;
        
        if (performerName && performerName.trim()) {
          const trimmedName = performerName.trim();

          // If this performer already has a valid performer_id, it might exist in the DB
          if (performer.performer_id && performer.id) {
            console.log('Existing performer:', trimmedName, performer.performer_id, 'position:', position);
            currentPerformerIds.add(performer.performer_id);
            
            const existingPerformer = existingPerformerMap.get(performer.performer_id);
            const newTime = instanceTimes[instanceId]?.[position] ?? '8m';
            const updates: Partial<{ position: number; performance_time: string }> = {};

            // Check if position has changed and update if needed
            if (existingPerformer && existingPerformer.position !== position) {
              updates.position = position;
            }

            // Check if performance_time has changed
            if (existingPerformer && (existingPerformer.performance_time ?? '8m') !== newTime) {
              updates.performance_time = newTime;
            }

            if (Object.keys(updates).length > 0) {
              const { error: updateError } = await showsService.updateShowInstancePerformer(performer.id, updates);
              if (updateError) {
                console.error('Failed to update performer:', updateError);
              }
            }
            continue;
          }

          console.log('Processing new performer:', trimmedName, 'position:', position);

          // Find or create performer profile by name (now with normalization)
          const { data: performerProfile, error: performerError } = await performerService.findOrCreatePerformerByName(trimmedName);

          if (performerError) {
            console.error('Failed to find/create performer profile:', performerError);
            setError(`Failed to create performer profile for ${trimmedName}: ${performerError.message || 'Unknown error'}`);
            hadPerformerError = true;
            continue;
          }

          if (!performerProfile) {
            console.error('No performer profile returned');
            continue;
          }

          console.log('Found/created performer profile:', performerProfile);

          // Check if this performer is already linked to this show instance
          if (existingPerformerMap.has(performerProfile.id)) {
            console.log('Performer already linked to show instance:', trimmedName);
            currentPerformerIds.add(performerProfile.id);
            
            // Update position if changed
            const existingPerformer = existingPerformerMap.get(performerProfile.id)!;
            if (existingPerformer.position !== position) {
              console.log(`Updating position for ${trimmedName} from ${existingPerformer.position} to ${position}`);
              const { error: updateError } = await showsService.updateShowInstancePerformer(existingPerformer.id, { position });
              if (updateError) {
                console.error('Failed to update performer position:', updateError);
              }
            }
            continue;
          }

          // Create a properly typed object with position
          const performerData = {
            show_instance_id: instanceId,
            performer_id: performerProfile.id,
            position, // Add explicit position
            booking_status: 'pending' as const,
            payment_currency: 'USD',
            payment_status: 'unpaid' as const,
            performance_time: instanceTimes[instanceId]?.[position] ?? '8m',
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
          console.log('Removing performer no longer in list:', existingPerformer.performer_profile?.stage_name);
          const { error: deleteError } = await showsService.removePerformerFromShowInstance(existingPerformer.id);
          if (deleteError) {
            console.error('Failed to remove performer:', deleteError);
          }
        }
      }

      // Reload performers to get updated data with positions
      const { data: updatedPerformers, error: reloadError } = await showsService.getShowInstancePerformers(instanceId);
      console.log('Reloaded performers from DB:', updatedPerformers);

      if (reloadError) {
        console.error('Failed to reload performers:', reloadError);
        setError('Failed to reload performers after save');
      }

      if (updatedPerformers) {
        setInstancePerformers(prev => ({ ...prev, [instanceId]: updatedPerformers }));
        // Update saved state after successful save
        setSavedInstancePerformers(prev => ({ ...prev, [instanceId]: updatedPerformers }));
        // Update times to reflect saved performance_time values
        const updatedTimes = updatedPerformers.map(p => p.performance_time ?? '8m');
        setInstanceTimes(prev => ({ ...prev, [instanceId]: updatedTimes }));
      }

      // Clear dirty state after successful save
      setDirtyInstances(prev => {
        const newSet = new Set(prev);
        newSet.delete(instanceId);
        return newSet;
      });
      
      // Clear any previous errors only if no performer-level errors occurred
      if (!hadPerformerError) {
        setError(null);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to save show instance';
      setError(errorMessage);
      console.error('Error saving performers:', err);
      
      // Rollback to last saved state on error
      const savedPerformers = savedInstancePerformers[instanceId];
      if (savedPerformers) {
        console.log('Rolling back to last saved state');
        setInstancePerformers(prev => ({ ...prev, [instanceId]: savedPerformers }));
        // Clear dirty state since we've rolled back
        setDirtyInstances(prev => {
          const newSet = new Set(prev);
          newSet.delete(instanceId);
          return newSet;
        });
      }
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
              const performerNames = performers.map(p => {
                // Get name from temporary field (for unsaved performers) or from profile
                const tempName = (p as any)._tempName;
                // Only use stage_name for existing performers, not 'Unnamed Performer' 
                // This allows empty inputs for new performers being added
                if (tempName !== undefined) {
                  return tempName; // Could be empty string for new performers
                }
                return p.performer_profile?.stage_name || 'Unnamed Performer';
              });

              return (
                <Col key={instance.id} md={6} lg={4} className="mb-4">
                  <ShowInstanceCard
                    instance={instance}
                    listItems={performerNames}
                    onListItemsChange={(items) => handleInstanceListChange(instance.id, items)}
                    listTimes={instanceTimes[instance.id] ?? performers.map(() => '8m')}
                    onListTimesChange={(times) => handleInstanceTimesChange(instance.id, times)}
                    isDirty={dirtyInstances.has(instance.id)}
                    onDirtyChange={(isDirty) => handleInstanceDirtyChange(instance.id, isDirty)}
                    isSaving={savingInstances.has(instance.id)}
                    onSave={() => handleInstanceSave(instance.id)}
                    onDiscard={() => handleDiscard(instance.id)}
                    onDelete={handleInstanceDelete}
                    contactSummaries={instanceContactSummaries[instance.id]}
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