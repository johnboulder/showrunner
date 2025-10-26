import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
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
  Badge,
  Nav,
  Tab,
  InputGroup,
  Dropdown
} from 'react-bootstrap';
import type { Route } from './+types/shows';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { ShowCard } from '../components/ShowCard';
import { 
  showsService, 
  type Show, 
  type CreateShowData,
  type ShowCategory,
  type ShowStatus,
  type ShowSearchFilters,
  type ShowAnalytics
} from '../services/showsService';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Shows - Showrunner' }, { name: 'description', content: 'Manage your shows' }];
}

const ShowsManagement: React.FC = () => {
  const navigate = useNavigate();
  
  // State management
  const [shows, setShows] = useState<Show[]>([]);
  const [analytics, setAnalytics] = useState<ShowAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('all-shows');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [editingShow, setEditingShow] = useState<Show | null>(null);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ShowCategory[]>([]);
  const [statusFilter, setStatusFilter] = useState<ShowStatus[]>([]);
  const [genreFilter, setGenreFilter] = useState('');
  const [priceFilter, setPriceFilter] = useState<{ min?: number; max?: number }>({});
  
  // Form data for creating/editing shows
  const [formData, setFormData] = useState<Partial<CreateShowData>>({
    title: '',
    description: '',
    category: 'other',
    genre: '',
    duration_minutes: undefined,
    venue_requirements: [],
    ticket_price: undefined,
    max_capacity: undefined,
    status: 'draft'
  });
  
  const [venueRequirement, setVenueRequirement] = useState('');

  const categories: { value: ShowCategory; label: string; color: string }[] = [
    { value: 'comedy', label: 'Comedy', color: 'warning' },
    { value: 'music', label: 'Music', color: 'info' },
    { value: 'theater', label: 'Theater', color: 'success' },
    { value: 'dance', label: 'Dance', color: 'primary' },
    { value: 'spoken_word', label: 'Spoken Word', color: 'secondary' },
    { value: 'variety', label: 'Variety', color: 'danger' },
    { value: 'other', label: 'Other', color: 'light' }
  ];

  const statuses: { value: ShowStatus; label: string; color: string }[] = [
    { value: 'draft', label: 'Draft', color: 'warning' },
    { value: 'active', label: 'Active', color: 'success' },
    { value: 'archived', label: 'Archived', color: 'secondary' },
    { value: 'cancelled', label: 'Cancelled', color: 'danger' }
  ];

  useEffect(() => {
    loadShows();
    loadAnalytics();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [searchTerm, categoryFilter, statusFilter, genreFilter, priceFilter]);

  const loadShows = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await showsService.getShowsWithFilters();
      if (error) {
        setError(error.message);
      } else {
        setShows(data || []);
      }
    } catch (err) {
      setError('Failed to load shows');
    } finally {
      setIsLoading(false);
    }
  };

  const loadAnalytics = async () => {
    try {
      const { data, error } = await showsService.getShowAnalytics();
      if (error) {
        console.error('Failed to load analytics:', error);
      } else {
        setAnalytics(data);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    }
  };

  const applyFilters = async () => {
    const filters: ShowSearchFilters = {
      category: categoryFilter.length > 0 ? categoryFilter : undefined,
      status: statusFilter.length > 0 ? statusFilter : undefined,
      genre: genreFilter || undefined,
      priceRange: Object.keys(priceFilter).length > 0 ? priceFilter : undefined
    };

    try {
      setIsLoading(true);
      const { data, error } = await showsService.getShowsWithFilters(filters);
      if (error) {
        setError(error.message);
      } else {
        let filteredShows = data || [];
        
        // Apply text search
        if (searchTerm) {
          filteredShows = filteredShows.filter(show =>
            show.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            show.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            show.genre?.toLowerCase().includes(searchTerm.toLowerCase())
          );
        }
        
        setShows(filteredShows);
      }
    } catch (err) {
      setError('Failed to apply filters');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim()) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const showData: CreateShowData = {
        ...formData,
        title: formData.title.trim(),
        description: formData.description?.trim() || undefined,
      } as CreateShowData;

      const { data, error } = await showsService.createShow(showData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show created successfully!');
        setShows([data!, ...shows]);
        setShowCreateModal(false);
        resetForm();
        loadAnalytics(); // Refresh analytics
      }
    } catch (err) {
      setError('Failed to create show');
    } finally {
      setIsCreating(false);
    }
  };

  const handleEditShow = (show: Show) => {
    setEditingShow(show);
    setFormData({
      title: show.title,
      description: show.description,
      category: show.category,
      genre: show.genre,
      duration_minutes: show.duration_minutes,
      venue_requirements: show.venue_requirements,
      ticket_price: show.ticket_price,
      max_capacity: show.max_capacity,
      status: show.status
    });
    setShowEditModal(true);
  };

  const handleUpdateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingShow || !formData.title?.trim()) return;

    try {
      setIsCreating(true);
      setError(null);
      
      const { data, error } = await showsService.updateShow(editingShow.id, formData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show updated successfully!');
        setShows(shows.map(show => show.id === editingShow.id ? { ...show, ...formData } : show));
        setShowEditModal(false);
        setEditingShow(null);
        resetForm();
        loadAnalytics();
      }
    } catch (err) {
      setError('Failed to update show');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDuplicateShow = async (show: Show) => {
    const duplicateData: CreateShowData = {
      title: `${show.title} (Copy)`,
      description: show.description,
      category: show.category,
      genre: show.genre,
      duration_minutes: show.duration_minutes,
      venue_requirements: show.venue_requirements,
      ticket_price: show.ticket_price,
      max_capacity: show.max_capacity,
      status: 'draft'
    };

    try {
      const { data, error } = await showsService.createShow(duplicateData);
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show duplicated successfully!');
        setShows([data!, ...shows]);
        loadAnalytics();
      }
    } catch (err) {
      setError('Failed to duplicate show');
    }
  };

  const handleArchiveShow = async (show: Show) => {
    try {
      const { error } = await showsService.updateShow(show.id, { status: 'archived' });
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show archived successfully!');
        setShows(shows.map(s => s.id === show.id ? { ...s, status: 'archived' as ShowStatus } : s));
        loadAnalytics();
      }
    } catch (err) {
      setError('Failed to archive show');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      category: 'other',
      genre: '',
      duration_minutes: undefined,
      venue_requirements: [],
      ticket_price: undefined,
      max_capacity: undefined,
      status: 'draft'
    });
    setVenueRequirement('');
  };

  const addVenueRequirement = () => {
    if (venueRequirement.trim() && !formData.venue_requirements?.includes(venueRequirement.trim())) {
      setFormData(prev => ({
        ...prev,
        venue_requirements: [...(prev.venue_requirements || []), venueRequirement.trim()]
      }));
      setVenueRequirement('');
    }
  };

  const removeVenueRequirement = (requirement: string) => {
    setFormData(prev => ({
      ...prev,
      venue_requirements: prev.venue_requirements?.filter(req => req !== requirement) || []
    }));
  };

  const handleShowClick = (showId: string) => {
    navigate(`/shows/${showId}/manage`);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter([]);
    setStatusFilter([]);
    setGenreFilter('');
    setPriceFilter({});
  };

  const handleFilterChange = (filterType: string, value: string, checked: boolean) => {
    switch (filterType) {
      case 'category':
        setCategoryFilter(prev => 
          checked ? [...prev, value as ShowCategory] : prev.filter(c => c !== value)
        );
        break;
      case 'status':
        setStatusFilter(prev => 
          checked ? [...prev, value as ShowStatus] : prev.filter(s => s !== value)
        );
        break;
    }
  };

  const getFilteredShows = (filterType: string): Show[] => {
    switch (filterType) {
      case 'active':
        return shows.filter(show => show.status === 'active');
      case 'draft':
        return shows.filter(show => show.status === 'draft');
      case 'archived':
        return shows.filter(show => show.status === 'archived');
      default:
        return shows;
    }
  };

  const renderShowModal = (isEdit: boolean) => (
    <Modal show={isEdit ? showEditModal : showCreateModal} onHide={() => {
      if (isEdit) {
        setShowEditModal(false);
        setEditingShow(null);
      } else {
        setShowCreateModal(false);
      }
      resetForm();
    }} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>{isEdit ? 'Edit Show' : 'Create New Show'}</Modal.Title>
      </Modal.Header>
      <Form onSubmit={isEdit ? handleUpdateShow : handleCreateShow}>
        <Modal.Body>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Show Title *</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="Enter show title"
                  value={formData.title || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  required
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Category</Form.Label>
                <Form.Select
                  value={formData.category || 'other'}
                  onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value as ShowCategory }))}
                >
                  {categories.map(cat => (
                    <option key={cat.value} value={cat.value}>{cat.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Genre</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g., Stand-up, Jazz, Musical Theater"
                  value={formData.genre || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, genre: e.target.value }))}
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Duration (minutes)</Form.Label>
                <Form.Control
                  type="number"
                  min="1"
                  placeholder="120"
                  value={formData.duration_minutes || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, duration_minutes: Number(e.target.value) || undefined }))}
                />
              </Form.Group>
            </Col>

            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Ticket Price</Form.Label>
                <InputGroup>
                  <InputGroup.Text>$</InputGroup.Text>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="25.00"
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
                  placeholder="200"
                  value={formData.max_capacity || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, max_capacity: Number(e.target.value) || undefined }))}
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Status</Form.Label>
                <Form.Select
                  value={formData.status || 'draft'}
                  onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as ShowStatus }))}
                >
                  {statuses.map(status => (
                    <option key={status.value} value={status.value}>{status.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Venue Requirements</Form.Label>
                <InputGroup className="mb-2">
                  <Form.Control
                    type="text"
                    placeholder="Add requirement (e.g., sound system)"
                    value={venueRequirement}
                    onChange={(e) => setVenueRequirement(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addVenueRequirement())}
                  />
                  <Button variant="outline-secondary" onClick={addVenueRequirement}>
                    Add
                  </Button>
                </InputGroup>
                <div className="d-flex flex-wrap gap-1">
                  {formData.venue_requirements?.map((req, index) => (
                    <Badge 
                      key={index} 
                      bg="secondary" 
                      style={{ cursor: 'pointer' }}
                      onClick={() => removeVenueRequirement(req)}
                    >
                      {req} ×
                    </Badge>
                  ))}
                </div>
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              placeholder="Enter show description"
              value={formData.description || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button 
            variant="secondary" 
            onClick={() => {
              if (isEdit) {
                setShowEditModal(false);
                setEditingShow(null);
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
            disabled={isCreating || !formData.title?.trim()}
          >
            {isCreating ? (isEdit ? 'Updating...' : 'Creating...') : (isEdit ? 'Update Show' : 'Create Show')}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );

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

  const content = (
    <Container className="mt-4">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h4 className="mb-0">Show Management</h4>
              <div>
                <Button variant="outline-primary" size="sm" onClick={loadShows} className="me-2">
                  Refresh
                </Button>
                <Button variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
                  Create New Show
                </Button>
              </div>
            </Card.Header>
            
            <Card.Body>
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

              <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'all-shows')}>
                <Nav variant="tabs" className="mb-3">
                  <Nav.Item>
                    <Nav.Link eventKey="all-shows">
                      All Shows ({shows.length})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="active">
                      Active ({getFilteredShows('active').length})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="draft">
                      Drafts ({getFilteredShows('draft').length})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="analytics">
                      Analytics & Reports
                    </Nav.Link>
                  </Nav.Item>
                </Nav>

                <Tab.Content>
                  <Tab.Pane eventKey="all-shows" className="fade show active">
                    {/* Search and Filters */}
                    <Row className="mb-4">
                      <Col md={4}>
                        <InputGroup>
                          <InputGroup.Text>🔍</InputGroup.Text>
                          <Form.Control
                            type="text"
                            placeholder="Search shows..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </InputGroup>
                      </Col>
                      
                      <Col md={3}>
                        <Form.Control
                          type="text"
                          placeholder="Filter by genre"
                          value={genreFilter}
                          onChange={(e) => setGenreFilter(e.target.value)}
                        />
                      </Col>
                      
                      <Col md={2}>
                        <Form.Control
                          type="number"
                          placeholder="Min price"
                          value={priceFilter.min || ''}
                          onChange={(e) => setPriceFilter(prev => ({ ...prev, min: Number(e.target.value) || undefined }))}
                        />
                      </Col>
                      
                      <Col md={2}>
                        <Form.Control
                          type="number"
                          placeholder="Max price"
                          value={priceFilter.max || ''}
                          onChange={(e) => setPriceFilter(prev => ({ ...prev, max: Number(e.target.value) || undefined }))}
                        />
                      </Col>
                      
                      <Col md={1}>
                        <Button variant="outline-secondary" onClick={clearFilters} className="w-100">
                          Clear
                        </Button>
                      </Col>
                    </Row>

                    {/* Filter Categories */}
                    <Row className="mb-3">
                      <Col md={6}>
                        <small className="text-muted d-block mb-2">Categories:</small>
                        <div className="d-flex flex-wrap gap-2">
                          {categories.map(category => (
                            <Form.Check
                              key={category.value}
                              type="checkbox"
                              id={`category-${category.value}`}
                              label={category.label}
                              checked={categoryFilter.includes(category.value)}
                              onChange={(e) => handleFilterChange('category', category.value, e.target.checked)}
                            />
                          ))}
                        </div>
                      </Col>
                      
                      <Col md={6}>
                        <small className="text-muted d-block mb-2">Status:</small>
                        <div className="d-flex flex-wrap gap-2">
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
                        </div>
                      </Col>
                    </Row>

                    {/* Shows Grid */}
                    {shows.length === 0 ? (
                      <div className="text-center py-5">
                        <h5 className="text-muted">No shows found</h5>
                        <p className="text-muted">
                          {searchTerm || categoryFilter.length || statusFilter.length || genreFilter || Object.keys(priceFilter).length ? (
                            <>Try adjusting your filters or <Button variant="link" onClick={clearFilters}>clear all filters</Button></>
                          ) : (
                            <>Create your first show to start managing performances and scheduling.</>
                          )}
                        </p>
                      </div>
                    ) : (
                      <Row>
                        {shows.map(show => (
                          <Col key={show.id} lg={6} xl={4} className="mb-4">
                            <ShowCard
                              show={show}
                              onManage={handleShowClick}
                              onEdit={handleEditShow}
                              onDuplicate={handleDuplicateShow}
                              onArchive={handleArchiveShow}
                            />
                          </Col>
                        ))}
                      </Row>
                    )}
                  </Tab.Pane>

                  <Tab.Pane eventKey="active">
                    <Row>
                      {getFilteredShows('active').map(show => (
                        <Col key={show.id} lg={6} xl={4} className="mb-4">
                          <ShowCard
                            show={show}
                            onManage={handleShowClick}
                            onEdit={handleEditShow}
                            onDuplicate={handleDuplicateShow}
                            onArchive={handleArchiveShow}
                          />
                        </Col>
                      ))}
                    </Row>
                  </Tab.Pane>

                  <Tab.Pane eventKey="draft">
                    <Row>
                      {getFilteredShows('draft').map(show => (
                        <Col key={show.id} lg={6} xl={4} className="mb-4">
                          <ShowCard
                            show={show}
                            onManage={handleShowClick}
                            onEdit={handleEditShow}
                            onDuplicate={handleDuplicateShow}
                            onArchive={handleArchiveShow}
                          />
                        </Col>
                      ))}
                    </Row>
                  </Tab.Pane>

                  <Tab.Pane eventKey="analytics">
                    <Row>
                      <Col md={8}>
                        <h5>Show Analytics</h5>
                        {analytics && (
                          <Row>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-primary">{analytics.totalShows}</h3>
                                  <small className="text-muted">Total Shows</small>
                                </Card.Body>
                              </Card>
                            </Col>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-success">{analytics.totalInstances}</h3>
                                  <small className="text-muted">Total Performances</small>
                                </Card.Body>
                              </Card>
                            </Col>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-warning">{analytics.upcomingInstances}</h3>
                                  <small className="text-muted">Upcoming Shows</small>
                                </Card.Body>
                              </Card>
                            </Col>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-info">${analytics.totalRevenue.toLocaleString()}</h3>
                                  <small className="text-muted">Total Revenue</small>
                                </Card.Body>
                              </Card>
                            </Col>
                          </Row>
                        )}
                        
                        {analytics && (
                          <Row>
                            <Col md={6}>
                              <Card>
                                <Card.Header>Top Venues</Card.Header>
                                <Card.Body>
                                  {analytics.topVenues.map(({ venue, count }) => (
                                    <div key={venue} className="d-flex justify-content-between mb-2">
                                      <span>{venue}</span>
                                      <Badge bg="secondary">{count} shows</Badge>
                                    </div>
                                  ))}
                                </Card.Body>
                              </Card>
                            </Col>
                            
                            <Col md={6}>
                              <Card>
                                <Card.Header>Revenue by Month</Card.Header>
                                <Card.Body>
                                  {analytics.revenueByMonth.map(({ month, revenue }) => (
                                    <div key={month} className="d-flex justify-content-between mb-2">
                                      <span>{month}</span>
                                      <span><strong>${revenue.toLocaleString()}</strong></span>
                                    </div>
                                  ))}
                                </Card.Body>
                              </Card>
                            </Col>
                          </Row>
                        )}
                      </Col>
                      
                      <Col md={4}>
                        {analytics && (
                          <Card>
                            <Card.Header>Performance Status</Card.Header>
                            <Card.Body>
                              {Object.entries(analytics.performancesByStatus).map(([status, count]) => (
                                <div key={status} className="d-flex justify-content-between mb-2">
                                  <span>{status.replace('_', ' ')}</span>
                                  <Badge bg="light" text="dark">{count}</Badge>
                                </div>
                              ))}
                            </Card.Body>
                          </Card>
                        )}
                      </Col>
                    </Row>
                  </Tab.Pane>
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Create/Edit Show Modals */}
      {renderShowModal(false)}
      {renderShowModal(true)}
    </Container>
  );

  return (
    <ProtectedRoute>
      {content}
    </ProtectedRoute>
  );
};

export const showsPage: AppPage = {
  path: '/shows',
  name: 'Shows',
  pageRoot: <ShowsManagement />,
  description: 'Manage your shows and performances',
  showInNav: true,
};

export default ShowsManagement;
