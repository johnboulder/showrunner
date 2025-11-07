import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import { 
  Container, 
  Row, 
  Col, 
  Card, 
  Button, 
  Modal, 
  Form, 
  Alert, 
  Spinner, 
  Breadcrumb,
  Badge,
  Nav,
  Tab,
  ListGroup,
  Tabs,
  Offcanvas,
  InputGroup,
  ButtonGroup,
  OverlayTrigger,
  Tooltip
} from 'react-bootstrap';
import type { Route } from './+types/shows.$showId.manage';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { 
  showsService, 
  type Show, 
  type ShowInstance, 
  type CreateShowInstanceData,
  type InstanceStatus,
  type Venue,
  type Performer,
  type PerformerAssignment,
  type CreatePerformerAssignmentData
} from '../services/showsService';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Manage Show - Showrunner' }, { name: 'description', content: 'Manage show instances and performers' }];
}

function ManageShow() {
  const { showId } = useParams<{ showId: string }>();
  const navigate = useNavigate();
  
  // Core state
  const [show, setShow] = useState<Show | null>(null);
  const [instances, setInstances] = useState<ShowInstance[]>([]);
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  
  // Modals and UI state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPerformerModal, setShowPerformerModal] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [editingInstance, setEditingInstance] = useState<ShowInstance | null>(null);
  const [editingPerformer, setEditingPerformer] = useState<PerformerAssignment | null>(null);
  const [selectedInstance, setSelectedInstance] = useState<ShowInstance | null>(null);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingInstance, setEditingInstance] = useState<ShowInstance | null>(null);
  const [copyingInstance, setCopyingInstance] = useState<ShowInstance | null>(null);
  
  // Form data
  const [formData, setFormData] = useState<Partial<CreateShowInstanceData>>({
    show_date: '',
    venue_name: '',
    venue_address: '',
    status: 'scheduled',
    notes: ''
  });

  const statusOptions: { value: InstanceStatus; label: string; color: string }[] = [
    { value: 'scheduled', label: 'Scheduled', color: 'warning' },
    { value: 'confirmed', label: 'Confirmed', color: 'success' },
    { value: 'in_progress', label: 'In Progress', color: 'primary' },
    { value: 'completed', label: 'Completed', color: 'secondary' },
    { value: 'cancelled', label: 'Cancelled', color: 'danger' },
    { value: 'archived', label: 'Archived', color: 'dark' }
  ];

  useEffect(() => {
    if (showId) {
      loadData();
    }
  }, [showId]);

  const loadData = async () => {
    if (!showId) return;
    
    try {
      setIsLoading(true);
      
      // Load show details, instances, and venues in parallel
      const [showResult, instancesResult, venuesResult] = await Promise.all([
        showsService.getShowsWithFilters(), 
        showsService.getShowInstancesEnhanced(showId),
        showsService.getVenues()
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

      if (venuesResult.error) {
        console.warn('Failed to load venues:', venuesResult.error);
      } else {
        setVenues(venuesResult.data || []);
      }

    } catch (err) {
      setError('Failed to load show data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.show_date || !showId) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const instanceData: CreateShowInstanceData = {
        show_id: showId,
        show_date: formData.show_date,
        venue_name: formData.venue_name,
        venue_address: formData.venue_address,
        status: formData.status || 'scheduled',
        notes: formData.notes
      };

      const { data, error } = await showsService.createShowInstance(instanceData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance created successfully!');
        setInstances([data!, ...instances]);
        setShowCreateModal(false);
        resetForm();
      }
    } catch (err) {
      setError('Failed to create show instance');
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditInstance = (instance: ShowInstance) => {
    setEditingInstance(instance);
    setFormData({
      show_date: instance.show_date,
      venue_name: instance.venue_name,
      venue_address: instance.venue_address,
      status: instance.status,
      notes: instance.notes
    });
    setShowEditModal(true);
  };

  const handleUpdateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstance) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const { data, error } = await showsService.updateShowInstance(editingInstance.id, formData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance updated successfully!');
        setInstances(instances.map(inst => 
          inst.id === editingInstance.id ? { ...inst, ...formData } : inst
        ));
        setShowEditModal(false);
        setEditingInstance(null);
        resetForm();
      }
    } catch (err) {
      setError('Failed to update show instance');
    } finally {
      setIsCreating(false);
    }
  };

  const handleStatusChange = async (instanceId: string, status: InstanceStatus) => {
    try {
      const { error } = await showsService.updateInstanceStatus(instanceId, status);
      if (error) {
        setError(error.message);
      } else {
        setSuccess(`Instance status updated to ${status}`);
        setInstances(instances.map(inst => 
          inst.id === instanceId ? { ...inst, status } : inst
        ));
      }
    } catch (err) {
      setError('Failed to update instance status');
    }
  };

  const handleCopyInstance = (instance: ShowInstance) => {
    setCopyingInstance(instance);
    setFormData({
      show_date: '', // Clear date so user can set new one
      venue_name: instance.venue_name,
      venue_address: instance.venue_address,
      status: 'scheduled', // Reset to scheduled
      notes: instance.notes
    });
    setShowCopyModal(true);
  };

  const handleCreateCopy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!copyingInstance || !formData.show_date) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const { data, error } = await showsService.duplicateShowInstance(
        copyingInstance.id, 
        formData.show_date
      );

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance copied successfully!');
        // Add the new instance to the list
        if (data) {
          setInstances([data, ...instances]);
        }
        setShowCopyModal(false);
        setCopyingInstance(null);
        resetForm();
      }
    } catch (err) {
      setError('Failed to copy show instance');
    } finally {
      setIsCreating(false);
    }
  };

  const handleArchiveInstance = async (instanceId: string) => {
    try {
      const { error } = await showsService.archiveShowInstance(instanceId);
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance archived successfully!');
        // Update the instance status to archived
        setInstances(instances.map(inst => 
          inst.id === instanceId ? { ...inst, status: 'archived' } : inst
        ));
      }
    } catch (err) {
      setError('Failed to archive show instance');
    }
  };

  const resetForm = () => {
    setFormData({
      show_date: '',
      venue_name: '',
      venue_address: '',
      status: 'scheduled',
      notes: ''
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status: InstanceStatus): string => {
    const statusOption = statusOptions.find(opt => opt.value === status);
    return statusOption?.color || 'light';
  };

  const getFilteredInstances = () => {
    return instances.filter(instance => {
      if (!showArchived && instance.status === 'archived') {
        return false;
      }
      return true;
    });
  };

  const renderCopyModal = () => (
    <Modal show={showCopyModal} onHide={() => {
      setShowCopyModal(false);
      setCopyingInstance(null);
      resetForm();
    }}>
      <Modal.Header closeButton>
        <Modal.Title>
          Copy Show Instance
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleCreateCopy}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          
          {copyingInstance && (
            <Alert variant="info">
              <strong>Copying from:</strong> {formatDate(copyingInstance.show_date)}
              {copyingInstance.venue_name && ` at ${copyingInstance.venue_name}`}
            </Alert>
          )}
          
          <Form.Group className="mb-3">
            <Form.Label>New Show Date & Time *</Form.Label>
            <Form.Control
              type="datetime-local"
              value={formData.show_date || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, show_date: e.target.value }))}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Venue Name</Form.Label>
            <Form.Control
              type="text"
              value={formData.venue_name || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, venue_name: e.target.value }))}
              placeholder="Enter venue name..."
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Venue Address</Form.Label>
            <Form.Control
              type="text"
              value={formData.venue_address || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, venue_address: e.target.value }))}
              placeholder="Enter venue address..."
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Notes</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={formData.notes || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Production notes, special requirements, etc..."
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => {
            setShowCopyModal(false);
            setCopyingInstance(null);
            resetForm();
          }}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isCreating}>
            {isCreating ? <Spinner size="sm" className="me-1" /> : null}
            Create Copy
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );

  const renderInstanceModal = (isEdit: boolean) => (
    <Modal show={isEdit ? showEditModal : showCreateModal} onHide={() => {
      if (isEdit) {
        setShowEditModal(false);
        setEditingInstance(null);
      } else {
        setShowCreateModal(false);
      }
      resetForm();
    }}>
      <Modal.Header closeButton>
        <Modal.Title>
          {isEdit ? 'Edit Show Instance' : 'Create New Show Instance'}
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={isEdit ? handleUpdateInstance : handleCreateInstance}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          
          <Form.Group className="mb-3">
            <Form.Label>Show Date & Time *</Form.Label>
            <Form.Control
              type="datetime-local"
              value={formData.show_date || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, show_date: e.target.value }))}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Venue Name</Form.Label>
            <Form.Control
              type="text"
              value={formData.venue_name || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, venue_name: e.target.value }))}
              placeholder="Enter venue name..."
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Venue Address</Form.Label>
            <Form.Control
              type="text"
              value={formData.venue_address || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, venue_address: e.target.value }))}
              placeholder="Enter venue address..."
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Status</Form.Label>
            <Form.Select
              value={formData.status || 'scheduled'}
              onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as InstanceStatus }))}
            >
              {statusOptions.map(status => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Notes</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={formData.notes || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Production notes, special requirements, etc..."
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button 
            variant="secondary" 
            onClick={() => {
              if (isEdit) {
                setShowEditModal(false);
                setEditingInstance(null);
              } else {
                setShowCreateModal(false);
              }
              resetForm();
            }}
          >
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isCreating}>
            {isCreating && <Spinner animation="border" size="sm" className="me-2" />}
            {isEdit ? 'Update' : 'Create'} Instance
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );

  if (isLoading) {
    return (
      <ProtectedRoute>
        <Container className="text-center py-5">
          <Spinner animation="border" />
          <div className="mt-2">Loading show...</div>
        </Container>
      </ProtectedRoute>
    );
  }

  if (!show) {
    return (
      <ProtectedRoute>
        <Container className="py-4">
          <Alert variant="danger">
            Show not found. <Button variant="link" onClick={() => navigate('/shows')}>Return to Shows</Button>
          </Alert>
        </Container>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <Container fluid className="py-4">
        <Row>
          <Col>
            <Breadcrumb>
              <Breadcrumb.Item href="#" onClick={() => navigate('/shows')}>
                Shows
              </Breadcrumb.Item>
              <Breadcrumb.Item active>{show.title}</Breadcrumb.Item>
            </Breadcrumb>

            <div className="d-flex justify-content-between align-items-center mb-4">
              <div>
                <h1>{show.title}</h1>
                <p className="text-muted mb-0">
                  <Badge bg="secondary" className="me-2">{show.status}</Badge>
                  {show.notes && (
                    <small>{show.notes}</small>
                  )}
                </p>
              </div>
              <Button 
                variant="primary" 
                onClick={() => setShowCreateModal(true)}
              >
                Schedule New Performance
              </Button>
            </div>

            {success && (
              <Alert variant="success" dismissible onClose={() => setSuccess(null)}>
                {success}
              </Alert>
            )}
            {error && (
              <Alert variant="danger" dismissible onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            <div className="d-flex justify-content-between align-items-center mb-3">
              <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'instances')}>
                <Nav variant="tabs">
                  <Nav.Item>
                    <Nav.Link eventKey="instances">
                      Show Instances ({getFilteredInstances().length}{!showArchived && instances.filter(i => i.status === 'archived').length > 0 ? ` + ${instances.filter(i => i.status === 'archived').length} archived` : ''})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="performers">
                      Performers
                    </Nav.Link>
                  </Nav.Item>
                </Nav>
              </Tab.Container>
              
              {activeTab === 'instances' && (
                <Form.Check 
                  type="switch"
                  id="show-archived"
                  label="Show Archived"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                />
              )}
            </div>

            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'instances')}>
              <Nav variant="tabs" className="d-none">
                {/* Hidden duplicate nav for structure */}
              </Nav>

              <Tab.Content>
                <Tab.Pane eventKey="instances">
                  {getFilteredInstances().length === 0 ? (
                    <Card className="text-center py-5">
                      <Card.Body>
                        <h5>No show instances scheduled</h5>
                        <p className="text-muted">Schedule your first performance to get started.</p>
                        <Button variant="primary" onClick={() => setShowCreateModal(true)}>
                          Schedule First Performance
                        </Button>
                      </Card.Body>
                    </Card>
                  ) : (
                    <Row className="g-4">
                      {getFilteredInstances()
                        .sort((a, b) => new Date(a.show_date).getTime() - new Date(b.show_date).getTime())
                        .map(instance => (
                          <Col key={instance.id} xs={12} lg={6}>
                            <Card className="h-100">
                              <Card.Header className="d-flex justify-content-between align-items-center">
                                <Badge bg={getStatusColor(instance.status)}>
                                  {instance.status}
                                </Badge>
                                <small className="text-muted">
                                  {formatDate(instance.show_date)}
                                </small>
                              </Card.Header>
                              <Card.Body>
                                {instance.venue_name && (
                                  <div className="mb-2">
                                    <strong>Venue:</strong> {instance.venue_name}
                                    {instance.venue_address && (
                                      <div className="text-muted small">
                                        {instance.venue_address}
                                      </div>
                                    )}
                                  </div>
                                )}
                                
                                {instance.notes && (
                                  <div className="mb-3">
                                    <strong>Notes:</strong>
                                    <div className="text-muted">{instance.notes}</div>
                                  </div>
                                )}

                                {instance.performers && instance.performers.length > 0 && (
                                  <div className="mb-3">
                                    <strong>Performers:</strong>
                                    <ListGroup variant="flush" className="mt-2">
                                      {instance.performers.map(performer => (
                                        <ListGroup.Item key={performer.id} className="px-0">
                                          <div className="d-flex justify-content-between align-items-center">
                                            <div>
                                              <strong>{performer.performer_name}</strong>
                                              <div className="text-muted small">{performer.role}</div>
                                            </div>
                                            <Badge bg={performer.status === 'confirmed' ? 'success' : 
                                                      performer.status === 'pending' ? 'warning' : 'danger'}>
                                              {performer.status}
                                            </Badge>
                                          </div>
                                        </ListGroup.Item>
                                      ))}
                                    </ListGroup>
                                  </div>
                                )}
                              </Card.Body>
                              <Card.Footer>
                                <div className="d-flex gap-2 flex-wrap">
                                  <Button
                                    variant="outline-secondary"
                                    size="sm"
                                    onClick={() => handleEditInstance(instance)}
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    variant="outline-info"
                                    size="sm"
                                    onClick={() => handleCopyInstance(instance)}
                                    title="Copy this instance to create a new one"
                                  >
                                    Copy
                                  </Button>
                                  {instance.status !== 'completed' && instance.status !== 'cancelled' && instance.status !== 'archived' && (
                                    <>
                                      {instance.status === 'scheduled' && (
                                        <Button
                                          variant="success"
                                          size="sm"
                                          onClick={() => handleStatusChange(instance.id, 'confirmed')}
                                        >
                                          Confirm
                                        </Button>
                                      )}
                                      {instance.status === 'confirmed' && (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          onClick={() => handleStatusChange(instance.id, 'completed')}
                                        >
                                          Mark Complete
                                        </Button>
                                      )}
                                      <Button
                                        variant="outline-warning"
                                        size="sm"
                                        onClick={() => handleArchiveInstance(instance.id)}
                                        title="Archive this instance"
                                      >
                                        Archive
                                      </Button>
                                      <Button
                                        variant="outline-danger"
                                        size="sm"
                                        onClick={() => handleStatusChange(instance.id, 'cancelled')}
                                      >
                                        Cancel
                                      </Button>
                                    </>
                                  )}
                                </div>
                              </Card.Footer>
                            </Card>
                          </Col>
                        ))}
                    </Row>
                  )}
                </Tab.Pane>

                <Tab.Pane eventKey="performers">
                  <Card>
                    <Card.Body className="text-center py-5">
                      <h5>Performer Management</h5>
                      <p className="text-muted">
                        Performer coordination features will be added here.
                      </p>
                      <p className="text-muted small">
                        This will include performer search, booking, and assignment to specific show instances.
                      </p>
                    </Card.Body>
                  </Card>
                </Tab.Pane>
              </Tab.Content>
            </Tab.Container>
          </Col>
        </Row>

        {renderInstanceModal(false)}
        {renderInstanceModal(true)}
        {renderCopyModal()}
      </Container>
    </ProtectedRoute>
  );
}

export default ManageShow;