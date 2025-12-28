import React, { useState, useEffect } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Form,
  Alert,
  Spinner,
  Badge,
  Nav,
  Tab,
  Modal,
  InputGroup
} from 'react-bootstrap';
import { ProtectedRoute } from '../components/protected-route';
import { CalendarEventCard } from '../components/calendar-event-card';
import { useRole, PERMISSIONS } from '../contexts/role-context';
import { calendarService, type ShowEvent, type CalendarFilters, type CreateShowEvent, type Venue } from '../services/calendar-service';

export function meta() {
  return [
    { title: 'Schedule - Showrunner' },
    { name: 'description', content: 'View and manage your schedule' },
  ];
}

const UpcomingScheduleCalendar: React.FC = () => {
  const { hasPermission } = useRole();
  const [events, setEvents] = useState<ShowEvent[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('calendar');
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Filters
  const [viewMode, setViewMode] = useState<'week' | 'month' | 'list'>('list');
  const [dateRange, setDateRange] = useState({
    start: new Date(new Date().setDate(new Date().getDate() - 7)), // Last week
    end: new Date(new Date().setDate(new Date().getDate() + 30))   // Next month
  });
  const [eventTypeFilter, setEventTypeFilter] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string[]>(['confirmed', 'draft']);
  const [venueFilter, setVenueFilter] = useState<string[]>([]);

  // New Event Form
  const [newEvent, setNewEvent] = useState<Partial<CreateShowEvent>>({
    title: '',
    description: '',
    startTime: new Date(),
    endTime: new Date(new Date().getTime() + 2 * 60 * 60 * 1000), // 2 hours from now
    eventType: 'show',
    tags: []
  });

  const eventTypes = [
    { value: 'show', label: 'Show', color: 'primary' },
    { value: 'rehearsal', label: 'Rehearsal', color: 'warning' },
    { value: 'meeting', label: 'Meeting', color: 'info' },
    { value: 'availability_block', label: 'Blocked Time', color: 'secondary' }
  ];

  const statuses = [
    { value: 'draft', label: 'Draft', color: 'warning' },
    { value: 'confirmed', label: 'Confirmed', color: 'success' },
    { value: 'cancelled', label: 'Cancelled', color: 'danger' },
    { value: 'completed', label: 'Completed', color: 'info' }
  ];

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const filters: CalendarFilters = {
        startDate: dateRange.start,
        endDate: dateRange.end,
        eventTypes: eventTypeFilter.length > 0 ? eventTypeFilter as any : undefined,
        statuses: statusFilter.length > 0 ? statusFilter as any : undefined,
        venueIds: venueFilter.length > 0 ? venueFilter : undefined,
      };

      const response = await calendarService.getEvents(filters);
      
      if (response.error) {
        throw new Error(response.error.message || 'Failed to fetch events');
      }

      setEvents(response.data);
    } catch (err) {
      console.error('Error fetching events:', err);
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  const fetchVenues = async () => {
    try {
      const response = await calendarService.getVenues();
      if (response.error) {
        console.error('Failed to fetch venues:', response.error);
      } else {
        setVenues(response.data);
      }
    } catch (err) {
      console.error('Error fetching venues:', err);
    }
  };

  const handleCreateEvent = async () => {
    if (!newEvent.title || !newEvent.startTime || !newEvent.endTime) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      setError('');
      const response = await calendarService.createEvent(newEvent as CreateShowEvent);
      
      if (response.error) {
        throw new Error(response.error.message || 'Failed to create event');
      }

      setSuccess('Event created successfully!');
      setShowCreateModal(false);
      setNewEvent({
        title: '',
        description: '',
        startTime: new Date(),
        endTime: new Date(new Date().getTime() + 2 * 60 * 60 * 1000),
        eventType: 'show',
        tags: []
      });
      fetchEvents();
    } catch (err) {
      console.error('Error creating event:', err);
      setError(err instanceof Error ? err.message : 'Failed to create event');
    }
  };

  const handleFilterChange = (filterType: string, value: string, checked: boolean) => {
    switch (filterType) {
      case 'eventType':
        setEventTypeFilter(prev => 
          checked ? [...prev, value] : prev.filter(t => t !== value)
        );
        break;
      case 'status':
        setStatusFilter(prev => 
          checked ? [...prev, value] : prev.filter(s => s !== value)
        );
        break;
      case 'venue':
        setVenueFilter(prev => 
          checked ? [...prev, value] : prev.filter(v => v !== value)
        );
        break;
    }
  };

  const clearFilters = () => {
    setEventTypeFilter([]);
    setStatusFilter(['confirmed', 'draft']);
    setVenueFilter([]);
  };

  const getUpcomingEvents = () => {
    const now = new Date();
    return events
      .filter(event => event.startTime > now)
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
      .slice(0, 5);
  };

  const getTodaysEvents = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    return events.filter(event => 
      event.startTime >= today && event.startTime < tomorrow
    );
  };

  useEffect(() => {
    fetchEvents();
    fetchVenues();
  }, [dateRange, eventTypeFilter, statusFilter, venueFilter]);

  const content = (
    <Container className="mt-4">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h4 className="mb-0">Schedule & Calendar</h4>
              <div>
                <Button variant="outline-primary" size="sm" onClick={fetchEvents} className="me-2">
                  Refresh
                </Button>
                {hasPermission(PERMISSIONS.SHOW_CREATE) && (
                  <Button variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
                    New Event
                  </Button>
                )}
              </div>
            </Card.Header>
            
            <Card.Body>
              {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')}>
                  {error}
                </Alert>
              )}
              
              {success && (
                <Alert variant="success" dismissible onClose={() => setSuccess('')}>
                  {success}
                </Alert>
              )}

              <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'calendar')}>
                <Nav variant="tabs" className="mb-3">
                  <Nav.Item>
                    <Nav.Link eventKey="calendar">Calendar ({events.length})</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="upcoming">Upcoming ({getUpcomingEvents().length})</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="today">Today ({getTodaysEvents().length})</Nav.Link>
                  </Nav.Item>
                </Nav>

                <Tab.Content>
                  <Tab.Pane eventKey="calendar">
                    {/* Filters */}
                    <Row className="mb-4">
                      <Col md={3}>
                        <Form.Group>
                          <Form.Label>Date Range</Form.Label>
                          <Form.Control
                            type="date"
                            value={dateRange.start.toISOString().split('T')[0]}
                            onChange={(e) => setDateRange(prev => ({ 
                              ...prev, 
                              start: new Date(e.target.value) 
                            }))}
                          />
                          <Form.Control
                            type="date"
                            className="mt-1"
                            value={dateRange.end.toISOString().split('T')[0]}
                            onChange={(e) => setDateRange(prev => ({ 
                              ...prev, 
                              end: new Date(e.target.value) 
                            }))}
                          />
                        </Form.Group>
                      </Col>
                      
                      <Col md={3}>
                        <Form.Group>
                          <Form.Label>Event Types</Form.Label>
                          {eventTypes.map(type => (
                            <Form.Check
                              key={type.value}
                              type="checkbox"
                              id={`event-type-${type.value}`}
                              label={type.label}
                              checked={eventTypeFilter.includes(type.value)}
                              onChange={(e) => handleFilterChange('eventType', type.value, e.target.checked)}
                            />
                          ))}
                        </Form.Group>
                      </Col>
                      
                      <Col md={3}>
                        <Form.Group>
                          <Form.Label>Status</Form.Label>
                          {statuses.map(status => (
                            <Form.Check
                              key={status.value}
                              type="checkbox"
                              id={`status-${status.value}`}
                              label={status.label}
                              checked={statusFilter.includes(status.value)}
                              onChange={(e) => handleFilterChange('status', status.value, e.target.checked)}
                            />
                          ))}
                        </Form.Group>
                      </Col>
                      
                      <Col md={3}>
                        <Form.Group>
                          <Form.Label>Venues</Form.Label>
                          {venues.slice(0, 4).map(venue => (
                            <Form.Check
                              key={venue.id}
                              type="checkbox"
                              id={`venue-${venue.id}`}
                              label={venue.name}
                              checked={venueFilter.includes(venue.id)}
                              onChange={(e) => handleFilterChange('venue', venue.id, e.target.checked)}
                            />
                          ))}
                          <Button variant="link" size="sm" onClick={clearFilters} className="p-0 mt-1">
                            Clear Filters
                          </Button>
                        </Form.Group>
                      </Col>
                    </Row>

                    {/* Events List */}
                    {loading ? (
                      <div className="text-center py-4">
                        <Spinner animation="border" />
                        <p className="mt-2">Loading events...</p>
                      </div>
                    ) : events.length === 0 ? (
                      <div className="text-center py-5">
                        <h5 className="text-muted">No events found</h5>
                        <p className="text-muted">
                          Try adjusting your filters or <Button variant="link" onClick={clearFilters}>clear all filters</Button>
                        </p>
                      </div>
                    ) : (
                      <Row>
                        {events.map(event => (
                          <Col key={event.id} lg={6} className="mb-3">
                            <CalendarEventCard
                              event={event}
                              onEdit={() => console.log('Edit event', event.id)}
                              onDelete={() => console.log('Delete event', event.id)}
                            />
                          </Col>
                        ))}
                      </Row>
                    )}
                  </Tab.Pane>

                  <Tab.Pane eventKey="upcoming">
                    <h5>Upcoming Events</h5>
                    {getUpcomingEvents().length === 0 ? (
                      <p className="text-muted">No upcoming events scheduled.</p>
                    ) : (
                      <Row>
                        {getUpcomingEvents().map(event => (
                          <Col key={event.id} md={12} className="mb-3">
                            <CalendarEventCard
                              event={event}
                              onEdit={() => console.log('Edit event', event.id)}
                            />
                          </Col>
                        ))}
                      </Row>
                    )}
                  </Tab.Pane>

                  <Tab.Pane eventKey="today">
                    <h5>Today's Events</h5>
                    {getTodaysEvents().length === 0 ? (
                      <p className="text-muted">No events scheduled for today.</p>
                    ) : (
                      <Row>
                        {getTodaysEvents().map(event => (
                          <Col key={event.id} md={12} className="mb-3">
                            <CalendarEventCard
                              event={event}
                              onEdit={() => console.log('Edit event', event.id)}
                            />
                          </Col>
                        ))}
                      </Row>
                    )}
                  </Tab.Pane>
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Create Event Modal */}
      <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Create New Event</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Title *</Form.Label>
                <Form.Control
                  type="text"
                  value={newEvent.title || ''}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Enter event title"
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Event Type</Form.Label>
                <Form.Select
                  value={newEvent.eventType || 'show'}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, eventType: e.target.value as any }))}
                >
                  {eventTypes.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={newEvent.description || ''}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="Event description..."
                />
              </Form.Group>
            </Col>

            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Start Date & Time *</Form.Label>
                <Form.Control
                  type="datetime-local"
                  value={newEvent.startTime ? new Date(newEvent.startTime.getTime() - newEvent.startTime.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, startTime: new Date(e.target.value) }))}
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>End Date & Time *</Form.Label>
                <Form.Control
                  type="datetime-local"
                  value={newEvent.endTime ? new Date(newEvent.endTime.getTime() - newEvent.endTime.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, endTime: new Date(e.target.value) }))}
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Venue</Form.Label>
                <Form.Select
                  value={newEvent.venueId || ''}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, venueId: e.target.value || undefined }))}
                >
                  <option value="">Select a venue...</option>
                  {venues.map(venue => (
                    <option key={venue.id} value={venue.id}>
                      {venue.name}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Row>
                <Col>
                  <Form.Group className="mb-3">
                    <Form.Label>Ticket Price</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.01"
                      value={newEvent.ticketPrice || ''}
                      onChange={(e) => setNewEvent(prev => ({ ...prev, ticketPrice: parseFloat(e.target.value) || undefined }))}
                      placeholder="0.00"
                    />
                  </Form.Group>
                </Col>
                <Col>
                  <Form.Group className="mb-3">
                    <Form.Label>Max Capacity</Form.Label>
                    <Form.Control
                      type="number"
                      value={newEvent.maxCapacity || ''}
                      onChange={(e) => setNewEvent(prev => ({ ...prev, maxCapacity: parseInt(e.target.value) || undefined }))}
                      placeholder="100"
                    />
                  </Form.Group>
                </Col>
              </Row>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Notes</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={newEvent.notes || ''}
              onChange={(e) => setNewEvent(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Additional notes or special requirements..."
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleCreateEvent}>
            Create Event
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );

  return (
    <ProtectedRoute
      requiredPermission={PERMISSIONS.CALENDAR_VIEW_ALL}
      accessDeniedMessage="You need calendar access permissions to view the schedule."
    >
      {content}
    </ProtectedRoute>
  );
};

export default UpcomingScheduleCalendar;
