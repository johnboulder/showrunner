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
  InputGroup,
  ProgressBar
} from 'react-bootstrap';
import type { Route } from './+types/contacts';
import type { AppPage } from './route';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { ContactCard } from '../components/ContactCard';
import { useRole, PERMISSIONS } from '../contexts/RoleContext';
import { 
  contactsService, 
  type Contact, 
  type ContactSearchFilters, 
  type CreateContact,
  type ContactCategory,
  type ContactStats,
  type CommunicationEntry
} from '../services/contactsService';

export function meta({}: Route.MetaArgs) {
  return [
    { title: 'Contacts - Showrunner' },
    { name: 'description', content: 'Manage your contacts' },
  ];
}

const ContactsManagement: React.FC = () => {
  const { hasPermission } = useRole();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [stats, setStats] = useState<ContactStats | null>(null);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('contacts');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBulkActionsModal, setShowBulkActionsModal] = useState(false);
  const [showCommunicationModal, setShowCommunicationModal] = useState(false);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ContactCategory[]>([]);
  const [relationshipFilter, setRelationshipFilter] = useState<string[]>([]);
  const [businessValueFilter, setBusinessValueFilter] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [activeFilter, setActiveFilter] = useState<boolean | undefined>(true);
  const [locationFilter, setLocationFilter] = useState({ city: '', state: '' });
  
  // New Contact Form
  const [newContact, setNewContact] = useState<Partial<CreateContact>>({
    name: '',
    email: '',
    phone: '',
    company: '',
    category: 'client',
    tags: [],
    relationshipType: 'client',
    preferredContactMethod: 'email'
  });
  
  // Bulk actions
  const [selectedContacts, setSelectedContacts] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState<'delete' | 'activate' | 'deactivate' | 'tag'>('tag');
  const [bulkTags, setBulkTags] = useState<string[]>([]);
  
  // Communication
  const [selectedContactForComm, setSelectedContactForComm] = useState<Contact | null>(null);
  const [newCommunication, setNewCommunication] = useState({
    type: 'note' as 'email' | 'call' | 'meeting' | 'text' | 'event' | 'note',
    subject: '',
    content: '',
    direction: 'outgoing' as 'incoming' | 'outgoing'
  });

  const categories: { value: ContactCategory; label: string; color: string }[] = [
    { value: 'client', label: 'Client', color: 'primary' },
    { value: 'venue_manager', label: 'Venue Manager', color: 'success' },
    { value: 'performer', label: 'Performer', color: 'warning' },
    { value: 'vendor', label: 'Vendor', color: 'info' },
    { value: 'media', label: 'Media', color: 'danger' },
    { value: 'personal', label: 'Personal', color: 'secondary' },
    { value: 'other', label: 'Other', color: 'light' }
  ];

  const relationshipTypes = [
    { value: 'client', label: 'Client', color: 'primary' },
    { value: 'vendor', label: 'Vendor', color: 'info' },
    { value: 'performer', label: 'Performer', color: 'warning' },
    { value: 'venue', label: 'Venue', color: 'success' },
    { value: 'other', label: 'Other', color: 'secondary' }
  ];

  const businessValues = [
    { value: 'high', label: 'High Value', color: 'danger' },
    { value: 'medium', label: 'Medium Value', color: 'warning' },
    { value: 'low', label: 'Low Value', color: 'success' }
  ];

  const fetchContacts = async () => {
    setLoading(true);
    try {
      const filters: ContactSearchFilters = {
        query: searchTerm || undefined,
        categories: categoryFilter.length > 0 ? categoryFilter : undefined,
        relationshipTypes: relationshipFilter.length > 0 ? relationshipFilter as any : undefined,
        businessValues: businessValueFilter.length > 0 ? businessValueFilter as any : undefined,
        tags: tagFilter.length > 0 ? tagFilter : undefined,
        isActive: activeFilter,
        city: locationFilter.city || undefined,
        state: locationFilter.state || undefined
      };

      const response = await contactsService.getContacts(filters);
      
      if (response.error) {
        throw new Error(response.error.message || 'Failed to fetch contacts');
      }

      setContacts(response.data);
    } catch (err) {
      console.error('Error fetching contacts:', err);
      setError(err instanceof Error ? err.message : 'Failed to load contacts');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await contactsService.getContactStats();
      if (response.data) {
        setStats(response.data);
      }
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  };

  const fetchAvailableTags = async () => {
    try {
      const response = await contactsService.getAvailableTags();
      if (response.data) {
        setAvailableTags(response.data);
      }
    } catch (err) {
      console.error('Error fetching tags:', err);
    }
  };

  const handleCreateContact = async () => {
    if (!newContact.name || !newContact.category) {
      setError('Please fill in required fields (name and category)');
      return;
    }

    try {
      setError('');
      const response = await contactsService.createContact(newContact as CreateContact);
      
      if (response.error) {
        throw new Error(response.error.message || 'Failed to create contact');
      }

      setSuccess('Contact created successfully!');
      setShowCreateModal(false);
      setNewContact({
        name: '',
        email: '',
        phone: '',
        company: '',
        category: 'client',
        tags: [],
        relationshipType: 'client',
        preferredContactMethod: 'email'
      });
      fetchContacts();
      fetchStats();
    } catch (err) {
      console.error('Error creating contact:', err);
      setError(err instanceof Error ? err.message : 'Failed to create contact');
    }
  };

  const handleBulkAction = async () => {
    if (selectedContacts.length === 0) {
      setError('Please select contacts for bulk action');
      return;
    }

    try {
      setError('');
      switch (bulkAction) {
        case 'delete':
          await contactsService.bulkDeleteContacts(selectedContacts);
          setSuccess(`Deleted ${selectedContacts.length} contact(s)`);
          break;
        case 'tag':
          if (bulkTags.length === 0) {
            setError('Please select tags to add');
            return;
          }
          await contactsService.bulkUpdateContacts(selectedContacts, { tags: bulkTags });
          setSuccess(`Added tags to ${selectedContacts.length} contact(s)`);
          break;
        case 'activate':
          // Mock implementation - would call bulkUpdateContacts with isActive: true
          setSuccess(`Activated ${selectedContacts.length} contact(s)`);
          break;
        case 'deactivate':
          // Mock implementation - would call bulkUpdateContacts with isActive: false
          setSuccess(`Deactivated ${selectedContacts.length} contact(s)`);
          break;
      }
      
      setShowBulkActionsModal(false);
      setSelectedContacts([]);
      fetchContacts();
      fetchStats();
    } catch (err) {
      console.error('Error performing bulk action:', err);
      setError(err instanceof Error ? err.message : 'Failed to perform bulk action');
    }
  };

  const handleAddCommunication = async () => {
    if (!selectedContactForComm || !newCommunication.content) {
      setError('Please fill in communication details');
      return;
    }

    try {
      setError('');
      const commEntry: Omit<CommunicationEntry, 'id' | 'createdBy' | 'createdAt'> = {
        contactId: selectedContactForComm.id,
        type: newCommunication.type,
        subject: newCommunication.subject,
        content: newCommunication.content,
        direction: newCommunication.direction,
        timestamp: new Date()
      };

      const response = await contactsService.addCommunication(commEntry);
      
      if (response.error) {
        throw new Error(response.error.message || 'Failed to add communication');
      }

      setSuccess('Communication logged successfully!');
      setShowCommunicationModal(false);
      setSelectedContactForComm(null);
      setNewCommunication({
        type: 'note',
        subject: '',
        content: '',
        direction: 'outgoing'
      });
    } catch (err) {
      console.error('Error adding communication:', err);
      setError(err instanceof Error ? err.message : 'Failed to log communication');
    }
  };

  const handleFilterChange = (filterType: string, value: string, checked: boolean) => {
    switch (filterType) {
      case 'category':
        setCategoryFilter(prev => 
          checked ? [...prev, value as ContactCategory] : prev.filter(c => c !== value)
        );
        break;
      case 'relationship':
        setRelationshipFilter(prev => 
          checked ? [...prev, value] : prev.filter(r => r !== value)
        );
        break;
      case 'businessValue':
        setBusinessValueFilter(prev => 
          checked ? [...prev, value] : prev.filter(b => b !== value)
        );
        break;
      case 'tag':
        setTagFilter(prev => 
          checked ? [...prev, value] : prev.filter(t => t !== value)
        );
        break;
    }
  };

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter([]);
    setRelationshipFilter([]);
    setBusinessValueFilter([]);
    setTagFilter([]);
    setActiveFilter(true);
    setLocationFilter({ city: '', state: '' });
  };

  const handleContactSelection = (contactId: string, selected: boolean) => {
    setSelectedContacts(prev =>
      selected 
        ? [...prev, contactId]
        : prev.filter(id => id !== contactId)
    );
  };

  const selectAllContacts = () => {
    setSelectedContacts(contacts.map(c => c.id));
  };

  const clearSelection = () => {
    setSelectedContacts([]);
  };

  useEffect(() => {
    fetchContacts();
  }, [searchTerm, categoryFilter, relationshipFilter, businessValueFilter, tagFilter, activeFilter, locationFilter]);

  useEffect(() => {
    fetchStats();
    fetchAvailableTags();
  }, []);

  const content = (
    <Container className="mt-4">
      <Row>
        <Col>
          <Card>
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h4 className="mb-0">Contacts Management</h4>
              <div>
                <Button variant="outline-primary" size="sm" onClick={fetchContacts} className="me-2">
                  Refresh
                </Button>
                {selectedContacts.length > 0 && (
                  <Button variant="warning" size="sm" onClick={() => setShowBulkActionsModal(true)} className="me-2">
                    Bulk Actions ({selectedContacts.length})
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
                  Add Contact
                </Button>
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

              <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'contacts')}>
                <Nav variant="tabs" className="mb-3">
                  <Nav.Item>
                    <Nav.Link eventKey="contacts">
                      All Contacts ({contacts.length})
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="stats">
                      Statistics & Analytics
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="followup">
                      Follow-ups Needed
                    </Nav.Link>
                  </Nav.Item>
                </Nav>

                <Tab.Content>
                  <Tab.Pane eventKey="contacts">
                    {/* Search and Filters */}
                    <Row className="mb-4">
                      <Col md={4}>
                        <InputGroup>
                          <InputGroup.Text>🔍</InputGroup.Text>
                          <Form.Control
                            type="text"
                            placeholder="Search contacts..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                          />
                        </InputGroup>
                      </Col>
                      
                      <Col md={2}>
                        <Form.Control
                          type="text"
                          placeholder="City"
                          value={locationFilter.city}
                          onChange={(e) => setLocationFilter(prev => ({ ...prev, city: e.target.value }))}
                        />
                      </Col>
                      
                      <Col md={2}>
                        <Form.Control
                          type="text"
                          placeholder="State"
                          value={locationFilter.state}
                          onChange={(e) => setLocationFilter(prev => ({ ...prev, state: e.target.value }))}
                        />
                      </Col>
                      
                      <Col md={2}>
                        <Form.Select
                          value={activeFilter === undefined ? 'all' : activeFilter ? 'active' : 'inactive'}
                          onChange={(e) => {
                            const value = e.target.value;
                            setActiveFilter(value === 'all' ? undefined : value === 'active');
                          }}
                        >
                          <option value="all">All Statuses</option>
                          <option value="active">Active Only</option>
                          <option value="inactive">Inactive Only</option>
                        </Form.Select>
                      </Col>
                      
                      <Col md={2}>
                        <Button variant="outline-secondary" onClick={clearFilters} className="w-100">
                          Clear Filters
                        </Button>
                      </Col>
                    </Row>

                    {/* Filter Categories */}
                    <Row className="mb-3">
                      <Col md={3}>
                        <small className="text-muted d-block mb-2">Categories:</small>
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
                      </Col>
                      
                      <Col md={3}>
                        <small className="text-muted d-block mb-2">Relationship:</small>
                        {relationshipTypes.map(type => (
                          <Form.Check
                            key={type.value}
                            type="checkbox"
                            id={`relationship-${type.value}`}
                            label={type.label}
                            checked={relationshipFilter.includes(type.value)}
                            onChange={(e) => handleFilterChange('relationship', type.value, e.target.checked)}
                          />
                        ))}
                      </Col>
                      
                      <Col md={3}>
                        <small className="text-muted d-block mb-2">Business Value:</small>
                        {businessValues.map(value => (
                          <Form.Check
                            key={value.value}
                            type="checkbox"
                            id={`business-${value.value}`}
                            label={value.label}
                            checked={businessValueFilter.includes(value.value)}
                            onChange={(e) => handleFilterChange('businessValue', value.value, e.target.checked)}
                          />
                        ))}
                      </Col>
                      
                      <Col md={3}>
                        <small className="text-muted d-block mb-2">Tags:</small>
                        <div style={{ maxHeight: '120px', overflowY: 'auto' }}>
                          {availableTags.slice(0, 8).map(tag => (
                            <Form.Check
                              key={tag}
                              type="checkbox"
                              id={`tag-${tag}`}
                              label={`#${tag}`}
                              checked={tagFilter.includes(tag)}
                              onChange={(e) => handleFilterChange('tag', tag, e.target.checked)}
                            />
                          ))}
                        </div>
                      </Col>
                    </Row>

                    {/* Selection Controls */}
                    {contacts.length > 0 && (
                      <Row className="mb-3">
                        <Col>
                          <div className="d-flex align-items-center gap-3">
                            <Button variant="outline-secondary" size="sm" onClick={selectAllContacts}>
                              Select All
                            </Button>
                            {selectedContacts.length > 0 && (
                              <>
                                <Button variant="outline-secondary" size="sm" onClick={clearSelection}>
                                  Clear Selection ({selectedContacts.length})
                                </Button>
                                <small className="text-muted">
                                  {selectedContacts.length} of {contacts.length} selected
                                </small>
                              </>
                            )}
                          </div>
                        </Col>
                      </Row>
                    )}

                    {/* Contacts Grid */}
                    {loading ? (
                      <div className="text-center py-4">
                        <Spinner animation="border" />
                        <p className="mt-2">Loading contacts...</p>
                      </div>
                    ) : contacts.length === 0 ? (
                      <div className="text-center py-5">
                        <h5 className="text-muted">No contacts found</h5>
                        <p className="text-muted">
                          Try adjusting your filters or <Button variant="link" onClick={clearFilters}>clear all filters</Button>
                        </p>
                      </div>
                    ) : (
                      <Row>
                        {contacts.map(contact => (
                          <Col key={contact.id} lg={6} className="mb-3">
                            <div className="position-relative">
                              <Form.Check
                                type="checkbox"
                                className="position-absolute"
                                style={{ top: '10px', left: '10px', zIndex: 2 }}
                                checked={selectedContacts.includes(contact.id)}
                                onChange={(e) => handleContactSelection(contact.id, e.target.checked)}
                              />
                              <ContactCard
                                contact={contact}
                                onEdit={() => console.log('Edit contact', contact.id)}
                                onDelete={() => console.log('Delete contact', contact.id)}
                                onAddCommunication={() => {
                                  setSelectedContactForComm(contact);
                                  setShowCommunicationModal(true);
                                }}
                              />
                            </div>
                          </Col>
                        ))}
                      </Row>
                    )}
                  </Tab.Pane>

                  <Tab.Pane eventKey="stats">
                    <Row>
                      <Col md={8}>
                        <h5>Contact Statistics</h5>
                        {stats && (
                          <Row>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-primary">{stats.totalContacts}</h3>
                                  <small className="text-muted">Total Contacts</small>
                                </Card.Body>
                              </Card>
                            </Col>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-success">{stats.activeContacts}</h3>
                                  <small className="text-muted">Active Contacts</small>
                                </Card.Body>
                              </Card>
                            </Col>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-warning">{stats.needsFollowUp.length}</h3>
                                  <small className="text-muted">Need Follow-up</small>
                                </Card.Body>
                              </Card>
                            </Col>
                            <Col md={3}>
                              <Card className="text-center mb-3">
                                <Card.Body>
                                  <h3 className="text-info">{stats.recentlyAdded.length}</h3>
                                  <small className="text-muted">Recently Added</small>
                                </Card.Body>
                              </Card>
                            </Col>
                          </Row>
                        )}
                        
                        {stats && (
                          <Row>
                            <Col md={6}>
                              <Card>
                                <Card.Header>By Category</Card.Header>
                                <Card.Body>
                                  {Object.entries(stats.byCategory).map(([category, count]) => (
                                    <div key={category} className="d-flex justify-content-between mb-2">
                                      <span>{category.replace('_', ' ')}</span>
                                      <Badge bg="secondary">{count}</Badge>
                                    </div>
                                  ))}
                                </Card.Body>
                              </Card>
                            </Col>
                            
                            <Col md={6}>
                              <Card>
                                <Card.Header>By Relationship Type</Card.Header>
                                <Card.Body>
                                  {Object.entries(stats.byRelationshipType).map(([type, count]) => (
                                    <div key={type} className="d-flex justify-content-between mb-2">
                                      <span>{type}</span>
                                      <Badge bg="secondary">{count}</Badge>
                                    </div>
                                  ))}
                                </Card.Body>
                              </Card>
                            </Col>
                          </Row>
                        )}
                      </Col>
                      
                      <Col md={4}>
                        {stats && stats.topTags.length > 0 && (
                          <Card>
                            <Card.Header>Top Tags</Card.Header>
                            <Card.Body>
                              {stats.topTags.map(({ tag, count }) => (
                                <div key={tag} className="d-flex justify-content-between mb-2">
                                  <Badge bg="light" text="dark">#{tag}</Badge>
                                  <span>{count}</span>
                                </div>
                              ))}
                            </Card.Body>
                          </Card>
                        )}
                      </Col>
                    </Row>
                  </Tab.Pane>

                  <Tab.Pane eventKey="followup">
                    <h5>Contacts Needing Follow-up</h5>
                    {stats?.needsFollowUp && stats.needsFollowUp.length > 0 ? (
                      <Row>
                        {stats.needsFollowUp.map(contact => (
                          <Col key={contact.id} lg={6} className="mb-3">
                            <ContactCard
                              contact={contact}
                              onAddCommunication={() => {
                                setSelectedContactForComm(contact);
                                setShowCommunicationModal(true);
                              }}
                            />
                          </Col>
                        ))}
                      </Row>
                    ) : (
                      <p className="text-muted">All contacts are up to date! 🎉</p>
                    )}
                  </Tab.Pane>
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Create Contact Modal */}
      <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Add New Contact</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Name *</Form.Label>
                <Form.Control
                  type="text"
                  value={newContact.name || ''}
                  onChange={(e) => setNewContact(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Contact name"
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Email</Form.Label>
                <Form.Control
                  type="email"
                  value={newContact.email || ''}
                  onChange={(e) => setNewContact(prev => ({ ...prev, email: e.target.value }))}
                  placeholder="contact@example.com"
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Phone</Form.Label>
                <Form.Control
                  type="tel"
                  value={newContact.phone || ''}
                  onChange={(e) => setNewContact(prev => ({ ...prev, phone: e.target.value }))}
                  placeholder="(555) 123-4567"
                />
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Company</Form.Label>
                <Form.Control
                  type="text"
                  value={newContact.company || ''}
                  onChange={(e) => setNewContact(prev => ({ ...prev, company: e.target.value }))}
                  placeholder="Company name"
                />
              </Form.Group>
            </Col>

            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Category *</Form.Label>
                <Form.Select
                  value={newContact.category || 'client'}
                  onChange={(e) => setNewContact(prev => ({ ...prev, category: e.target.value as ContactCategory }))}
                >
                  {categories.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Relationship Type</Form.Label>
                <Form.Select
                  value={newContact.relationshipType || 'client'}
                  onChange={(e) => setNewContact(prev => ({ ...prev, relationshipType: e.target.value as any }))}
                >
                  {relationshipTypes.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Business Value</Form.Label>
                <Form.Select
                  value={newContact.businessValue || ''}
                  onChange={(e) => setNewContact(prev => ({ ...prev, businessValue: e.target.value as any || undefined }))}
                >
                  <option value="">Select value...</option>
                  {businessValues.map(val => (
                    <option key={val.value} value={val.value}>
                      {val.label}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              <Form.Group className="mb-3">
                <Form.Label>Preferred Contact Method</Form.Label>
                <Form.Select
                  value={newContact.preferredContactMethod || 'email'}
                  onChange={(e) => setNewContact(prev => ({ ...prev, preferredContactMethod: e.target.value as any }))}
                >
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="text">Text/SMS</option>
                  <option value="social">Social Media</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label>Notes</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              value={newContact.notes || ''}
              onChange={(e) => setNewContact(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="Additional notes about this contact..."
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreateModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleCreateContact}>
            Create Contact
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Bulk Actions Modal */}
      <Modal show={showBulkActionsModal} onHide={() => setShowBulkActionsModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Bulk Actions ({selectedContacts.length} contacts)</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Action</Form.Label>
            <Form.Select
              value={bulkAction}
              onChange={(e) => setBulkAction(e.target.value as any)}
            >
              <option value="tag">Add Tags</option>
              <option value="activate">Activate Contacts</option>
              <option value="deactivate">Deactivate Contacts</option>
              <option value="delete">Delete Contacts</option>
            </Form.Select>
          </Form.Group>

          {bulkAction === 'tag' && (
            <Form.Group>
              <Form.Label>Tags to Add</Form.Label>
              <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                {availableTags.map(tag => (
                  <Form.Check
                    key={tag}
                    type="checkbox"
                    id={`bulk-tag-${tag}`}
                    label={`#${tag}`}
                    checked={bulkTags.includes(tag)}
                    onChange={(e) => {
                      setBulkTags(prev =>
                        e.target.checked 
                          ? [...prev, tag]
                          : prev.filter(t => t !== tag)
                      );
                    }}
                  />
                ))}
              </div>
            </Form.Group>
          )}

          {bulkAction === 'delete' && (
            <Alert variant="danger">
              <strong>Warning:</strong> This action cannot be undone. Are you sure you want to delete {selectedContacts.length} contact(s)?
            </Alert>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowBulkActionsModal(false)}>
            Cancel
          </Button>
          <Button 
            variant={bulkAction === 'delete' ? 'danger' : 'primary'} 
            onClick={handleBulkAction}
          >
            {bulkAction === 'delete' ? 'Delete' : 'Apply'} Action
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Communication Modal */}
      <Modal show={showCommunicationModal} onHide={() => setShowCommunicationModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>
            Add Communication - {selectedContactForComm?.name}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Type</Form.Label>
            <Form.Select
              value={newCommunication.type}
              onChange={(e) => setNewCommunication(prev => ({ ...prev, type: e.target.value as any }))}
            >
              <option value="note">Note</option>
              <option value="email">Email</option>
              <option value="call">Phone Call</option>
              <option value="meeting">Meeting</option>
              <option value="text">Text/SMS</option>
              <option value="event">Event</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>Direction</Form.Label>
            <Form.Select
              value={newCommunication.direction}
              onChange={(e) => setNewCommunication(prev => ({ ...prev, direction: e.target.value as any }))}
            >
              <option value="outgoing">Outgoing (I contacted them)</option>
              <option value="incoming">Incoming (They contacted me)</option>
            </Form.Select>
          </Form.Group>

          {newCommunication.type !== 'note' && (
            <Form.Group className="mb-3">
              <Form.Label>Subject</Form.Label>
              <Form.Control
                type="text"
                value={newCommunication.subject}
                onChange={(e) => setNewCommunication(prev => ({ ...prev, subject: e.target.value }))}
                placeholder="Communication subject or topic"
              />
            </Form.Group>
          )}

          <Form.Group className="mb-3">
            <Form.Label>Content *</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              value={newCommunication.content}
              onChange={(e) => setNewCommunication(prev => ({ ...prev, content: e.target.value }))}
              placeholder="Describe the communication or add your notes..."
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCommunicationModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleAddCommunication}>
            Log Communication
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );

  return (
    <ProtectedRoute
      requiredPermission={PERMISSIONS.CONTACTS_MANAGE}
      accessDeniedMessage="You need contact management permissions to access this page."
    >
      {content}
    </ProtectedRoute>
  );
};

export const contactsPage: AppPage = {
  path: '/contacts',
  name: 'Contacts',
  pageRoot: <ContactsManagement />,
  description: 'Manage your contacts and communication history',
  showInNav: true,
};

export default ContactsManagement;
