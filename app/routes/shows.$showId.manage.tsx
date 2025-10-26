import React, { useState, useEffect } from 'react';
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
  InputGroup,
  ListGroup
} from 'react-bootstrap';
import type { Route } from './+types/shows.$showId.manage';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { ShowInstanceCard } from '../components/ShowInstanceCard';
import { 
  showsService, 
  type Show, 
  type ShowInstance, 
  type CreateShowInstanceData,
  type InstanceStatus,
  type Venue
} from '../services/showsService';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Manage Show - Showrunner' }, { name: 'description', content: 'Manage show instances' }];
}

function ManageShow() {
  const { showId } = useParams<{ showId: string }>();
  const navigate = useNavigate();
  
  // Core state
  const [show, setShow] = useState<Show | null>(null);
  const [instances, setInstances] = useState<ShowInstance[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('instances');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingInstance, setEditingInstance] = useState<ShowInstance | null>(null);
  
  // Form data
  const [formData, setFormData] = useState<Partial<CreateShowInstanceData>>({
    show_date: '',
    venue_id: '',
    venue_name: '',
    venue_address: '',
    ticket_price: undefined,
    max_capacity: undefined,
    status: 'scheduled',
    notes: ''
  });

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

      if (venuesResult.data) {
        setVenues(venuesResult.data);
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
        venue_id: formData.venue_id,
        venue_name: formData.venue_name,
        venue_address: formData.venue_address,
        ticket_price: formData.ticket_price || show?.ticket_price,
        max_capacity: formData.max_capacity || show?.max_capacity,
        status: formData.status,
        notes: formData.notes?.trim() || undefined,
      };

      const { data, error } = await showsService.createShowInstance(instanceData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance created successfully!');
        setInstances([...instances, data!].sort((a, b) => 
          new Date(a.show_date).getTime() - new Date(b.show_date).getTime()
        ));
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
      venue_id: instance.venue_id,
      venue_name: instance.venue_name,
      venue_address: instance.venue_address,
      ticket_price: instance.ticket_price,
      max_capacity: instance.max_capacity,
      status: instance.status,
      notes: instance.notes
    });
    setShowEditModal(true);
  };

  const handleUpdateInstance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstance || !formData.show_date) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const { error } = await showsService.updateShowInstance(editingInstance.id, formData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance updated successfully!');
        setInstances(instances.map(inst => 
          inst.id === editingInstance.id 
            ? { ...inst, ...formData } as ShowInstance
            : inst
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

  const handleDeleteInstance = async (instanceId: string) => {
    if (!window.confirm('Are you sure you want to delete this show instance?')) return;

    try {
      const { error } = await showsService.deleteShowInstance(instanceId);
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show instance deleted successfully!');
        setInstances(instances.filter(inst => inst.id !== instanceId));
      }
    } catch (err) {
      setError('Failed to delete show instance');
    }
  };

  const handleUpdateStatus = async (instanceId: string, status: InstanceStatus) => {
    try {
      const { error } = await showsService.updateInstanceStatus(instanceId, status);
      if (error) {
        setError(error.message);
      } else {
        setSuccess(`Show status updated to ${status}!`);
        setInstances(instances.map(inst => 
          inst.id === instanceId ? { ...inst, status } : inst
        ));
      }
    } catch (err) {
      setError('Failed to update status');
    }
  };

  const handleRecordSales = async (instanceId: string, ticketsSold: number, revenue: number) => {
    try {
      const { error } = await showsService.recordTicketSales(instanceId, ticketsSold, revenue);
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Ticket sales recorded successfully!');
        setInstances(instances.map(inst => 
          inst.id === instanceId ? { ...inst, tickets_sold: ticketsSold, revenue } : inst
        ));
      }
    } catch (err) {
      setError('Failed to record ticket sales');
    }
  };

  const resetForm = () => {
    setFormData({
      show_date: '',
      venue_id: '',
      venue_name: '',
      venue_address: '',
      ticket_price: show?.ticket_price,
      max_capacity: show?.max_capacity,
      status: 'scheduled',
      notes: ''
    });
  };

  const handleVenueSelect = (venueId: string) => {
    const venue = venues.find(v => v.id === venueId);
    if (venue) {
      setFormData(prev => ({
        ...prev,
        venue_id: venue.id,
        venue_name: venue.name,
        venue_address: `${venue.address}, ${venue.city}, ${venue.state}`,
        max_capacity: venue.capacity
      }));
    }
  };

  const renderInstanceModal = (isEdit: boolean) => {
    const dateTimeValue = formData.show_date ? new Date(formData.show_date) : null;
    const dateValue = dateTimeValue?.toISOString().split('T')[0] || '';
    const timeValue = dateTimeValue?.toTimeString().slice(0, 5) || '';

    return (
      <Modal 
        show={isEdit ? showEditModal : showCreateModal} 
        onHide={() => {
          if (isEdit) {
            setShowEditModal(false);
            setEditingInstance(null);
          } else {
            setShowCreateModal(false);
          }
          resetForm();
        }}
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>{isEdit ? 'Edit Show Instance' : 'Create New Show Instance'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={isEdit ? handleUpdateInstance : handleCreateInstance}>
          <Modal.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Show Date *</Form.Label>
                  <Form.Control
                    type="date"
                    value={dateValue}
                    onChange={(e) => {
                      const time = timeValue || '19:00';
                      const dateTime = `${e.target.value}T${time}`;
                      setFormData(prev => ({ ...prev, show_date: dateTime }));
                    }}
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Show Time *</Form.Label>
                  <Form.Control
                    type="time"
                    value={timeValue}
                    onChange={(e) => {
                      const date = dateValue || new Date().toISOString().split('T')[0];
                      const dateTime = `${date}T${e.target.value}`;
                      setFormData(prev => ({ ...prev, show_date: dateTime }));
                    }}
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Venue</Form.Label>
                  <Form.Select
                    value={formData.venue_id || ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        handleVenueSelect(e.target.value);
                      } else {
                        setFormData(prev => ({
                          ...prev,
                          venue_id: '',
                          venue_name: '',
                          venue_address: '',
                          max_capacity: show?.max_capacity
                        }));
                      }
                    }}
                  >
                    <option value="">Select venue...</option>
                    {venues.map(venue => (
                      <option key={venue.id} value={venue.id}>
                        {venue.name} ({venue.capacity} capacity)
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Status</Form.Label>
                  <Form.Select
                    value={formData.status || 'scheduled'}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as InstanceStatus }))}
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Venue Name (Custom)</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Custom venue name"
                    value={formData.venue_name || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, venue_name: e.target.value }))}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Venue Address</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Venue address"
                    value={formData.venue_address || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, venue_address: e.target.value }))}
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Ticket Price</Form.Label>
                  <InputGroup>
                    <InputGroup.Text>$</InputGroup.Text>
                    <Form.Control
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder={show?.ticket_price?.toString() || "25.00"}
                      value={formData.ticket_price || ''}
                      onChange={(e) => setFormData(prev => ({ ...prev, ticket_price: Number(e.target.value) || undefined }))}
                    />
                  </InputGroup>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Max Capacity</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    placeholder={show?.max_capacity?.toString() || "200"}
                    value={formData.max_capacity || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, max_capacity: Number(e.target.value) || undefined }))}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3">
              <Form.Label>Notes</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                placeholder="Enter any notes for this show instance"
                value={formData.notes || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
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
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button 
              variant="primary" 
              type="submit"
              disabled={isCreating || !formData.show_date}
            >
              {isCreating ? (isEdit ? 'Updating...' : 'Creating...') : (isEdit ? 'Update Instance' : 'Create Instance')}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    );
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

  const upcomingInstances = instances.filter(inst => new Date(inst.show_date) > new Date());
  const pastInstances = instances.filter(inst => new Date(inst.show_date) < new Date());
  const totalRevenue = instances.reduce((sum, inst) => sum + (inst.revenue || 0), 0);
  const totalTicketsSold = instances.reduce((sum, inst) => sum + (inst.tickets_sold || 0), 0);

  const content = (
    <Container className="mt-4">
      {/* Breadcrumb Navigation */}
      <Breadcrumb>
        <Breadcrumb.Item onClick={() => navigate('/shows')} style={{ cursor: 'pointer' }}>
          Shows
        </Breadcrumb.Item>
        <Breadcrumb.Item active>{show.title}</Breadcrumb.Item>
      </Breadcrumb>

      {/* Show Header */}
      <Card className="mb-4">
        <Card.Header>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h2 className="mb-1">{show.title}</h2>
              {show.description && <p className="text-muted mb-0">{show.description}</p>}
            </div>
            <div className="d-flex gap-2">
              <Badge bg={show.status === 'active' ? 'success' : show.status === 'draft' ? 'warning' : 'secondary'}>
                {show.status}
              </Badge>
              {show.category && (
                <Badge bg="info">{show.category.replace('_', ' ')}</Badge>
              )}
            </div>
          </div>
        </Card.Header>
        <Card.Body>
          <Row>
            <Col md={3}>
              <small className="text-muted d-block">Category</small>
              <strong>{show.category?.replace('_', ' ') || 'Not set'}</strong>
            </Col>
            <Col md={3}>
              <small className="text-muted d-block">Genre</small>
              <strong>{show.genre || 'Not set'}</strong>
            </Col>
            <Col md={3}>
              <small className="text-muted d-block">Duration</small>
              <strong>{show.duration_minutes ? `${show.duration_minutes} min` : 'Not set'}</strong>
            </Col>
            <Col md={3}>
              <small className="text-muted d-block">Default Price</small>
              <strong>{show.ticket_price ? `$${show.ticket_price}` : 'Not set'}</strong>
            </Col>
          </Row>
          {show.venue_requirements && show.venue_requirements.length > 0 && (
            <Row className="mt-3">
              <Col>
                <small className="text-muted d-block mb-1">Venue Requirements:</small>
                <div className="d-flex flex-wrap gap-1">
                  {show.venue_requirements.map((req, index) => (
                    <Badge key={index} bg="light" text="dark">
                      {req}
                    </Badge>
                  ))}
                </div>
              </Col>
            </Row>
          )}
        </Card.Body>
      </Card>

      {/* Alerts */}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      
      {success && (
        <Alert variant="success" dismissible onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      {/* Tabs */}
      <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'instances')}>
        <Card>
          <Card.Header>
            <Nav variant="tabs" className="card-header-tabs">
              <Nav.Item>
                <Nav.Link eventKey="instances">
                  All Instances ({instances.length})
                </Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="upcoming">
                  Upcoming ({upcomingInstances.length})
                </Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="past">
                  Past Shows ({pastInstances.length})
                </Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="analytics">
                  Analytics
                </Nav.Link>
              </Nav.Item>
            </Nav>
            <Button 
              variant="primary" 
              size="sm"
              onClick={() => setShowCreateModal(true)}
              className="ms-auto"
            >
              + Schedule Show
            </Button>
          </Card.Header>
          
          <Card.Body>
            <Tab.Content>
              <Tab.Pane eventKey="instances">
                {instances.length === 0 ? (
                  <div className="text-center py-5">
                    <h5 className="text-muted mb-3">No show instances scheduled yet</h5>
                    <p className="text-muted mb-4">
                      Create your first show instance to start scheduling performances.
                    </p>
                    <Button variant="primary" onClick={() => setShowCreateModal(true)}>
                      Schedule First Show
                    </Button>
                  </div>
                ) : (
                  <Row>
                    {instances.map(instance => (
                      <Col key={instance.id} lg={6} xl={4} className="mb-4">
                        <ShowInstanceCard
                          instance={instance}
                          onEdit={handleEditInstance}
                          onDelete={handleDeleteInstance}
                          onUpdateStatus={handleUpdateStatus}
                          onRecordSales={handleRecordSales}
                        />
                      </Col>
                    ))}
                  </Row>
                )}
              </Tab.Pane>

              <Tab.Pane eventKey="upcoming">
                <Row>
                  {upcomingInstances.map(instance => (
                    <Col key={instance.id} lg={6} xl={4} className="mb-4">
                      <ShowInstanceCard
                        instance={instance}
                        onEdit={handleEditInstance}
                        onDelete={handleDeleteInstance}
                        onUpdateStatus={handleUpdateStatus}
                        onRecordSales={handleRecordSales}
                      />
                    </Col>
                  ))}
                </Row>
              </Tab.Pane>

              <Tab.Pane eventKey="past">
                <Row>
                  {pastInstances.map(instance => (
                    <Col key={instance.id} lg={6} xl={4} className="mb-4">
                      <ShowInstanceCard
                        instance={instance}
                        onEdit={handleEditInstance}
                        onDelete={handleDeleteInstance}
                        onUpdateStatus={handleUpdateStatus}
                        onRecordSales={handleRecordSales}
                      />
                    </Col>
                  ))}
                </Row>
              </Tab.Pane>

              <Tab.Pane eventKey="analytics">
                <Row>
                  <Col md={3}>
                    <Card className="text-center mb-3">
                      <Card.Body>
                        <h3 className="text-primary">{instances.length}</h3>
                        <small className="text-muted">Total Shows</small>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3}>
                    <Card className="text-center mb-3">
                      <Card.Body>
                        <h3 className="text-success">${totalRevenue.toLocaleString()}</h3>
                        <small className="text-muted">Total Revenue</small>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3}>
                    <Card className="text-center mb-3">
                      <Card.Body>
                        <h3 className="text-info">{totalTicketsSold}</h3>
                        <small className="text-muted">Tickets Sold</small>
                      </Card.Body>
                    </Card>
                  </Col>
                  <Col md={3}>
                    <Card className="text-center mb-3">
                      <Card.Body>
                        <h3 className="text-warning">{upcomingInstances.length}</h3>
                        <small className="text-muted">Upcoming</small>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>

                <Row>
                  <Col md={6}>
                    <Card>
                      <Card.Header>Performance Status</Card.Header>
                      <Card.Body>
                        <ListGroup variant="flush">
                          {['scheduled', 'confirmed', 'completed', 'cancelled'].map(status => {
                            const count = instances.filter(i => i.status === status).length;
                            return (
                              <ListGroup.Item key={status} className="d-flex justify-content-between">
                                <span>{status.replace('_', ' ')}</span>
                                <Badge bg="secondary">{count}</Badge>
                              </ListGroup.Item>
                            );
                          })}
                        </ListGroup>
                      </Card.Body>
                    </Card>
                  </Col>

                  <Col md={6}>
                    <Card>
                      <Card.Header>Venue Usage</Card.Header>
                      <Card.Body>
                        <ListGroup variant="flush">
                          {Object.entries(
                            instances
                              .filter(i => i.venue_name)
                              .reduce((acc: Record<string, number>, inst) => {
                                const venue = inst.venue_name!;
                                acc[venue] = (acc[venue] || 0) + 1;
                                return acc;
                              }, {})
                          )
                            .sort(([,a], [,b]) => b - a)
                            .slice(0, 5)
                            .map(([venue, count]) => (
                              <ListGroup.Item key={venue} className="d-flex justify-content-between">
                                <span>{venue}</span>
                                <Badge bg="secondary">{count}</Badge>
                              </ListGroup.Item>
                            ))}
                        </ListGroup>
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              </Tab.Pane>
            </Tab.Content>
          </Card.Body>
        </Card>
      </Tab.Container>

      {/* Modals */}
      {renderInstanceModal(false)}
      {renderInstanceModal(true)}
    </Container>
  );

  return (
    <ProtectedRoute>
      {content}
    </ProtectedRoute>
  );
}

export default ManageShow;