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
  InputGroup,
  Badge
} from 'react-bootstrap';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { PerformerProfileCard } from '../components/PerformerProfileCard';
import { useRole, PERMISSIONS } from '../contexts/RoleContext';
import { performerService, type PerformerProfile, type PerformerSearchCriteria } from '../services/performerService';

const SPECIALTIES = [
  'comedy', 'music', 'magic', 'dance', 'acting', 'juggling',
  'acrobatics', 'ventriloquism', 'storytelling', 'impersonation',
  'face painting', 'balloon animals', 'mentalism', 'variety'
];

const EXPERIENCE_LEVELS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'professional', label: 'Professional' },
  { value: 'expert', label: 'Expert' }
];

const PerformersDirectory: React.FC = () => {
  const { hasPermission } = useRole();
  const [performers, setPerformers] = useState<PerformerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([]);
  const [selectedExperience, setSelectedExperience] = useState<string[]>([]);
  const [locationFilter, setLocationFilter] = useState({ city: '', state: '' });
  const [priceRange, setPriceRange] = useState({ min: '', max: '' });
  const [availabilityFilter, setAvailabilityFilter] = useState<string[]>(['available']);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchPerformers = async () => {
    setLoading(true);
    try {
      const criteria: PerformerSearchCriteria = {
        query: searchTerm || undefined,
        specialties: selectedSpecialties.length > 0 ? selectedSpecialties : undefined,
        experienceLevel: selectedExperience.length > 0 ? selectedExperience as any : undefined,
        location: locationFilter.city || locationFilter.state ? locationFilter : undefined,
        hourlyRate: priceRange.min || priceRange.max ? {
          min: priceRange.min ? parseFloat(priceRange.min) : undefined,
          max: priceRange.max ? parseFloat(priceRange.max) : undefined,
        } : undefined,
        page,
        limit: 12,
        sortBy: 'createdAt',
        sortOrder: 'desc'
      };

      const response = await performerService.searchPerformers(criteria);
      
      if (response.error) {
        throw new Error(response.error.message || 'Failed to fetch performers');
      }

      if (response.data) {
        setPerformers(response.data.performers);
        setTotalPages(response.data.pagination.totalPages);
      }
    } catch (err) {
      console.error('Error fetching performers:', err);
      setError(err instanceof Error ? err.message : 'Failed to load performers');
      setPerformers([
        // Mock data for demo
        {
          id: '1',
          userId: '1',
          stageName: 'Magic Mike',
          bio: 'Professional magician with 10+ years of experience in corporate and private events.',
          specialties: ['magic', 'comedy', 'mentalism'],
          experienceLevel: 'professional',
          hourlyRate: 200,
          currency: 'USD',
          availabilityStatus: 'available',
          contactPhone: '(555) 123-4567',
          contactEmail: 'mike@magicmike.com',
          location: { city: 'Los Angeles', state: 'CA', country: 'USA' },
          socialLinks: { instagram: '@magicmike', website: 'https://magicmike.com' },
          createdAt: new Date('2024-01-15'),
          updatedAt: new Date('2024-10-01'),
          averageRating: 4.8,
          totalReviews: 23,
          isVerified: true
        },
        {
          id: '2',
          userId: '2',
          stageName: 'Comedy Kate',
          bio: 'Stand-up comedian specializing in corporate entertainment and family-friendly shows.',
          specialties: ['comedy', 'storytelling', 'impersonation'],
          experienceLevel: 'intermediate',
          hourlyRate: 150,
          currency: 'USD',
          availabilityStatus: 'busy',
          contactPhone: '(555) 987-6543',
          contactEmail: 'kate@comedykate.com',
          location: { city: 'New York', state: 'NY', country: 'USA' },
          socialLinks: { instagram: '@comedykate', twitter: '@funnykate' },
          createdAt: new Date('2024-02-20'),
          updatedAt: new Date('2024-10-05'),
          averageRating: 4.5,
          totalReviews: 18,
          isVerified: false
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSpecialtyToggle = (specialty: string) => {
    setSelectedSpecialties(prev =>
      prev.includes(specialty)
        ? prev.filter(s => s !== specialty)
        : [...prev, specialty]
    );
  };

  const handleExperienceToggle = (level: string) => {
    setSelectedExperience(prev =>
      prev.includes(level)
        ? prev.filter(l => l !== level)
        : [...prev, level]
    );
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedSpecialties([]);
    setSelectedExperience([]);
    setLocationFilter({ city: '', state: '' });
    setPriceRange({ min: '', max: '' });
    setAvailabilityFilter(['available']);
    setPage(1);
  };

  useEffect(() => {
    fetchPerformers();
  }, [page, selectedSpecialties, selectedExperience, locationFilter, priceRange, availabilityFilter]);

  const handleSearch = () => {
    setPage(1);
    fetchPerformers();
  };

  const canViewPerformers = hasPermission(PERMISSIONS.PERFORMER_PROFILES_VIEW) || hasPermission(PERMISSIONS.USER_MANAGEMENT);

  const content = (
    <Container className="mt-4">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h4 className="mb-0">Performer Directory</h4>
              <div>
                <Button variant="outline-primary" size="sm" onClick={fetchPerformers} className="me-2">
                  Refresh
                </Button>
                <Button variant="outline-secondary" size="sm" onClick={clearFilters}>
                  Clear Filters
                </Button>
              </div>
            </Card.Header>
            
            <Card.Body>
              {error && (
                <Alert variant="danger" dismissible onClose={() => setError('')}>
                  {error}
                </Alert>
              )}

              {/* Search and Filters */}
              <Row className="mb-4">
                <Col md={6}>
                  <InputGroup>
                    <InputGroup.Text>🔍</InputGroup.Text>
                    <Form.Control
                      type="text"
                      placeholder="Search performers by name or bio..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    />
                    <Button variant="outline-primary" onClick={handleSearch}>
                      Search
                    </Button>
                  </InputGroup>
                </Col>
                
                <Col md={3}>
                  <Row>
                    <Col>
                      <Form.Control
                        type="text"
                        placeholder="City"
                        value={locationFilter.city}
                        onChange={(e) => setLocationFilter(prev => ({ ...prev, city: e.target.value }))}
                      />
                    </Col>
                    <Col>
                      <Form.Control
                        type="text"
                        placeholder="State"
                        value={locationFilter.state}
                        onChange={(e) => setLocationFilter(prev => ({ ...prev, state: e.target.value }))}
                      />
                    </Col>
                  </Row>
                </Col>
                
                <Col md={3}>
                  <Row>
                    <Col>
                      <Form.Control
                        type="number"
                        placeholder="Min $/hr"
                        value={priceRange.min}
                        onChange={(e) => setPriceRange(prev => ({ ...prev, min: e.target.value }))}
                      />
                    </Col>
                    <Col>
                      <Form.Control
                        type="number"
                        placeholder="Max $/hr"
                        value={priceRange.max}
                        onChange={(e) => setPriceRange(prev => ({ ...prev, max: e.target.value }))}
                      />
                    </Col>
                  </Row>
                </Col>
              </Row>

              {/* Specialty Filters */}
              <Row className="mb-3">
                <Col>
                  <small className="text-muted d-block mb-2">Specialties:</small>
                  <div>
                    {SPECIALTIES.map(specialty => (
                      <Button
                        key={specialty}
                        size="sm"
                        variant={selectedSpecialties.includes(specialty) ? 'primary' : 'outline-secondary'}
                        className="me-2 mb-2"
                        onClick={() => handleSpecialtyToggle(specialty)}
                      >
                        {specialty}
                      </Button>
                    ))}
                  </div>
                </Col>
              </Row>

              {/* Experience Level Filters */}
              <Row className="mb-4">
                <Col>
                  <small className="text-muted d-block mb-2">Experience Level:</small>
                  <div>
                    {EXPERIENCE_LEVELS.map(level => (
                      <Button
                        key={level.value}
                        size="sm"
                        variant={selectedExperience.includes(level.value) ? 'primary' : 'outline-secondary'}
                        className="me-2 mb-2"
                        onClick={() => handleExperienceToggle(level.value)}
                      >
                        {level.label}
                      </Button>
                    ))}
                  </div>
                </Col>
              </Row>

              {/* Results */}
              {loading ? (
                <div className="text-center py-4">
                  <Spinner animation="border" />
                  <p className="mt-2">Loading performers...</p>
                </div>
              ) : performers.length === 0 ? (
                <div className="text-center py-5">
                  <h5 className="text-muted">No performers found</h5>
                  <p className="text-muted">
                    Try adjusting your search criteria or <Button variant="link" onClick={clearFilters}>clear all filters</Button>
                  </p>
                </div>
              ) : (
                <>
                  <Row className="mb-3">
                    <Col>
                      <small className="text-muted">
                        Showing {performers.length} performer{performers.length !== 1 ? 's' : ''}
                        {page > 1 && ` (Page ${page} of ${totalPages})`}
                      </small>
                    </Col>
                  </Row>
                  
                  <Row>
                    {performers.map(performer => (
                      <Col key={performer.id} lg={4} md={6} className="mb-4">
                        <PerformerProfileCard
                          performer={performer}
                          compact={true}
                          onContact={() => console.log('Contact', performer.stageName)}
                          onEdit={() => console.log('Edit', performer.stageName)}
                        />
                      </Col>
                    ))}
                  </Row>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <Row>
                      <Col className="d-flex justify-content-center">
                        <div>
                          <Button
                            variant="outline-primary"
                            disabled={page <= 1}
                            onClick={() => setPage(page - 1)}
                            className="me-2"
                          >
                            Previous
                          </Button>
                          <span className="mx-3">
                            Page {page} of {totalPages}
                          </span>
                          <Button
                            variant="outline-primary"
                            disabled={page >= totalPages}
                            onClick={() => setPage(page + 1)}
                            className="ms-2"
                          >
                            Next
                          </Button>
                        </div>
                      </Col>
                    </Row>
                  )}
                </>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );

  return (
    <ProtectedRoute
      requiredPermission={PERMISSIONS.PERFORMER_PROFILES_VIEW}
      accessDeniedMessage="You need performer view permissions to access the performer directory."
    >
      {content}  
    </ProtectedRoute>
  );
};

export default PerformersDirectory;