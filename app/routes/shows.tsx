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
  InputGroup
} from 'react-bootstrap';
import type { Route } from './+types/shows';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { ShowCard } from '../components/ShowCard';
import { 
  showsService, 
  type Show, 
  type CreateShowData,
  type ShowStatus,
  type ShowSearchFilters
} from '../services/showsService';

export function meta({}: Route.MetaArgs) {
  return [{ title: 'Comedy Shows - Showrunner' }, { name: 'description', content: 'Manage your comedy shows' }];
}

const ShowsManagement: React.FC = () => {
  const navigate = useNavigate();
  
  // State management
  const [shows, setShows] = useState<Show[]>([]);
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
  const [statusFilter, setStatusFilter] = useState<ShowStatus[]>([]);
  
  // Form data for creating/editing shows
  const [formData, setFormData] = useState<Partial<CreateShowData>>({
    title: '',
    notes: '',
    status: 'draft'
  });

  const statuses: { value: ShowStatus; label: string; color: string }[] = [
    { value: 'draft', label: 'Draft', color: 'warning' },
    { value: 'active', label: 'Active', color: 'success' },
    { value: 'archived', label: 'Archived', color: 'secondary' },
    { value: 'cancelled', label: 'Cancelled', color: 'danger' }
  ];

  useEffect(() => {
    loadShows();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [searchTerm, statusFilter]);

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

  const applyFilters = async () => {
    const filters: ShowSearchFilters = {
      status: statusFilter.length > 0 ? statusFilter : undefined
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
            show.notes?.toLowerCase().includes(searchTerm.toLowerCase())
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
        title: formData.title.trim(),
        notes: formData.notes?.trim() || undefined,
        status: formData.status || 'draft'
      };

      const { data, error } = await showsService.createShow(showData);

      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show created successfully!');
        setShows([data!, ...shows]);
        setShowCreateModal(false);
        resetForm();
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
      notes: show.notes,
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
      notes: show.notes,
      status: 'draft'
    };

    try {
      const { data, error } = await showsService.createShow(duplicateData);
      
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Show duplicated successfully!');
        setShows([data!, ...shows]);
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
      }
    } catch (err) {
      setError('Failed to archive show');
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      notes: '',
      status: 'draft'
    });
  };

  const handleShowClick = (showId: string) => {
    navigate(`/shows/${showId}/manage`);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter([]);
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
    }}>
      <Modal.Header closeButton>
        <Modal.Title>{isEdit ? 'Edit Show' : 'Create New Show'}</Modal.Title>
      </Modal.Header>
      <Form onSubmit={isEdit ? handleUpdateShow : handleCreateShow}>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          
          <Form.Group className="mb-3">
            <Form.Label>Title *</Form.Label>
            <Form.Control
              type="text"
              value={formData.title || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Notes</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={formData.notes || ''}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Basic production notes..."
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Status</Form.Label>
            <Form.Select
              value={formData.status || 'draft'}
              onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as ShowStatus }))}
            >
              {statuses.map(status => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </Form.Select>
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
          >
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={isCreating}>
            {isCreating && <Spinner animation="border" size="sm" className="me-2" />}
            {isEdit ? 'Update' : 'Create'} Show
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );

  return (
    <ProtectedRoute>
      <Container fluid className="py-4">
        <Row>
          <Col>
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h1>Comedy Shows</h1>
              <Button 
                variant="primary" 
                onClick={() => setShowCreateModal(true)}
              >
                Create New Show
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

            <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'all-shows')}>
              <Nav variant="tabs" className="mb-4">
                <Nav.Item>
                  <Nav.Link eventKey="all-shows">All Shows ({shows.length})</Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link eventKey="active">Active ({getFilteredShows('active').length})</Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link eventKey="archived">Archived ({getFilteredShows('archived').length})</Nav.Link>
                </Nav.Item>
              </Nav>

              <div className="mb-4">
                <Row className="g-3">
                  <Col md={6}>
                    <InputGroup>
                      <Form.Control
                        type="text"
                        placeholder="Search shows..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                      {searchTerm && (
                        <Button variant="outline-secondary" onClick={() => setSearchTerm('')}>
                          Clear
                        </Button>
                      )}
                    </InputGroup>
                  </Col>
                  <Col md={3}>
                    <Form.Select
                      value=""
                      onChange={(e) => {
                        const status = e.target.value as ShowStatus;
                        if (status && !statusFilter.includes(status)) {
                          setStatusFilter([...statusFilter, status]);
                        }
                      }}
                    >
                      <option value="">Add status filter...</option>
                      {statuses.map(status => (
                        <option key={status.value} value={status.value}>
                          {status.label}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={3}>
                    <Button variant="outline-secondary" onClick={clearFilters}>
                      Clear Filters
                    </Button>
                  </Col>
                </Row>

                {statusFilter.length > 0 && (
                  <div className="mt-2">
                    <small className="text-muted">Active filters:</small>
                    <div className="mt-1">
                      {statusFilter.map(status => (
                        <Badge 
                          key={status}
                          bg="secondary" 
                          className="me-2"
                          style={{ cursor: 'pointer' }}
                          onClick={() => setStatusFilter(statusFilter.filter(s => s !== status))}
                        >
                          {status} ✕
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Tab.Content>
                {isLoading ? (
                  <div className="text-center py-5">
                    <Spinner animation="border" />
                    <div className="mt-2">Loading shows...</div>
                  </div>
                ) : (
                  <Tab.Pane eventKey={activeTab}>
                    <Row className="g-4">
                      {getFilteredShows(activeTab).map(show => (
                        <Col key={show.id} xs={12} md={6} lg={4}>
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
                    
                    {getFilteredShows(activeTab).length === 0 && (
                      <Card className="text-center py-5">
                        <Card.Body>
                          <h5>No shows found</h5>
                          <p className="text-muted">
                            {activeTab === 'all-shows' 
                              ? "You haven't created any shows yet." 
                              : `No ${activeTab} shows found.`
                            }
                          </p>
                          {activeTab === 'all-shows' && (
                            <Button 
                              variant="primary" 
                              onClick={() => setShowCreateModal(true)}
                            >
                              Create Your First Show
                            </Button>
                          )}
                        </Card.Body>
                      </Card>
                    )}
                  </Tab.Pane>
                )}
              </Tab.Content>
            </Tab.Container>
          </Col>
        </Row>

        {renderShowModal(false)}
        {renderShowModal(true)}
      </Container>
    </ProtectedRoute>
  );
};

const Shows = ShowsManagement;

export default Shows;