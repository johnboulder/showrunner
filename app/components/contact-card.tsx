import React, { useState } from 'react';
import { Card, Badge, Button, Modal, Row, Col, ListGroup } from 'react-bootstrap';
import type { Contact, CommunicationEntry } from '../services/contacts-service';

interface ContactCardProps {
  contact: Contact;
  onEdit?: () => void;
  onDelete?: () => void;
  onAddCommunication?: () => void;
  compact?: boolean;
  showActions?: boolean;
}

export const ContactCard: React.FC<ContactCardProps> = ({
  contact,
  onEdit,
  onDelete,
  onAddCommunication,
  compact = false,
  showActions = true
}) => {
  const [showDetails, setShowDetails] = useState(false);

  const getCategoryColor = (category: string): string => {
    switch (category) {
      case 'client': return 'primary';
      case 'venue_manager': return 'success';
      case 'performer': return 'warning';
      case 'vendor': return 'info';
      case 'media': return 'danger';
      case 'personal': return 'secondary';
      default: return 'light';
    }
  };

  const getBusinessValueColor = (value?: string): string => {
    switch (value) {
      case 'high': return 'danger';
      case 'medium': return 'warning';
      case 'low': return 'success';
      default: return 'secondary';
    }
  };

  const getRelationshipTypeColor = (type: string): string => {
    switch (type) {
      case 'client': return 'primary';
      case 'vendor': return 'info';
      case 'performer': return 'warning';
      case 'venue': return 'success';
      default: return 'secondary';
    }
  };

  const formatLastContact = (): string => {
    if (!contact.lastContactDate) return 'Never';
    
    const now = new Date();
    const lastContact = contact.lastContactDate;
    const diffTime = Math.abs(now.getTime() - lastContact.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays} days ago`;
    if (diffDays <= 30) return `${Math.ceil(diffDays / 7)} weeks ago`;
    return lastContact.toLocaleDateString();
  };

  const needsFollowUp = (): boolean => {
    if (!contact.lastContactDate) return false;
    const daysSinceContact = Math.ceil(
      (new Date().getTime() - contact.lastContactDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    return daysSinceContact > 30; // More than 30 days
  };

  return (
    <>
      <Card className={`mb-3 ${compact ? 'h-100' : ''} ${!contact.isActive ? 'opacity-75' : ''}`}>
        <Card.Body>
          <div className="d-flex justify-content-between align-items-start mb-2">
            <div>
              <Card.Title className="mb-1 h6">
                {contact.name}
                {!contact.isActive && <Badge bg="secondary" className="ms-2">Inactive</Badge>}
                {needsFollowUp() && <Badge bg="danger" className="ms-1">Follow-up</Badge>}
              </Card.Title>
              {contact.company && (
                <small className="text-muted d-block">{contact.company}</small>
              )}
              {contact.jobTitle && (
                <small className="text-muted d-block">{contact.jobTitle}</small>
              )}
            </div>
            <div className="text-end">
              <Badge bg={getCategoryColor(contact.category)} className="mb-1">
                {contact.category.replace('_', ' ')}
              </Badge>
              <br />
              <Badge bg={getRelationshipTypeColor(contact.relationshipType)}>
                {contact.relationshipType}
              </Badge>
            </div>
          </div>

          {/* Contact Info */}
          <div className="mb-2">
            {contact.email && (
              <div>
                <small className="text-muted">📧</small>
                <small className="ms-1">{contact.email}</small>
              </div>
            )}
            {contact.phone && (
              <div>
                <small className="text-muted">📱</small>
                <small className="ms-1">{contact.phone}</small>
              </div>
            )}
            {contact.address?.city && contact.address?.state && (
              <div>
                <small className="text-muted">📍</small>
                <small className="ms-1">{contact.address.city}, {contact.address.state}</small>
              </div>
            )}
          </div>

          {/* Business Value & Stats */}
          <div className="d-flex justify-content-between align-items-center mb-2">
            {contact.businessValue && (
              <Badge bg={getBusinessValueColor(contact.businessValue)} className="me-2">
                {contact.businessValue} value
              </Badge>
            )}
            <div className="text-end">
              {contact.totalInteractions && (
                <small className="text-muted">
                  {contact.totalInteractions} interactions
                </small>
              )}
            </div>
          </div>

          {/* Tags */}
          {contact.tags.length > 0 && (
            <div className="mb-2">
              {contact.tags.slice(0, compact ? 2 : 4).map((tag, index) => (
                <Badge key={index} bg="light" text="dark" className="me-1 mb-1">
                  #{tag}
                </Badge>
              ))}
              {contact.tags.length > (compact ? 2 : 4) && (
                <Badge bg="light" text="dark">
                  +{contact.tags.length - (compact ? 2 : 4)} more
                </Badge>
              )}
            </div>
          )}

          {/* Last Contact */}
          <div className="mb-2">
            <small className="text-muted">
              Last contact: {formatLastContact()}
              {contact.lastInteractionType && (
                <span className="ms-1">({contact.lastInteractionType})</span>
              )}
            </small>
          </div>

          {/* Social Links */}
          {contact.socialLinks && Object.keys(contact.socialLinks).length > 0 && !compact && (
            <div className="mb-2">
              {contact.socialLinks.linkedin && (
                <a href={`https://linkedin.com/in/${contact.socialLinks.linkedin}`} 
                   target="_blank" rel="noopener noreferrer" className="me-2">
                  💼
                </a>
              )}
              {contact.socialLinks.instagram && (
                <a href={`https://instagram.com/${contact.socialLinks.instagram.replace('@', '')}`} 
                   target="_blank" rel="noopener noreferrer" className="me-2">
                  📸
                </a>
              )}
              {contact.socialLinks.twitter && (
                <a href={`https://twitter.com/${contact.socialLinks.twitter.replace('@', '')}`} 
                   target="_blank" rel="noopener noreferrer" className="me-2">
                  🐦
                </a>
              )}
              {contact.socialLinks.website && (
                <a href={contact.socialLinks.website} target="_blank" rel="noopener noreferrer" className="me-2">
                  🌐
                </a>
              )}
            </div>
          )}

          {/* Actions */}
          {showActions && (
            <div className="d-flex gap-2 flex-wrap">
              <Button size="sm" variant="outline-primary" onClick={() => setShowDetails(true)}>
                Details
              </Button>
              {onAddCommunication && (
                <Button size="sm" variant="outline-success" onClick={onAddCommunication}>
                  Add Note
                </Button>
              )}
              {contact.email && (
                <Button size="sm" variant="outline-info" as="a" href={`mailto:${contact.email}`}>
                  Email
                </Button>
              )}
              {contact.phone && (
                <Button size="sm" variant="outline-warning" as="a" href={`tel:${contact.phone}`}>
                  Call
                </Button>
              )}
              {onEdit && (
                <Button size="sm" variant="outline-secondary" onClick={onEdit}>
                  Edit
                </Button>
              )}
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Details Modal */}
      <Modal show={showDetails} onHide={() => setShowDetails(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{contact.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row>
            <Col md={6}>
              <h6>Contact Information</h6>
              <ListGroup variant="flush" className="mb-3">
                {contact.company && (
                  <ListGroup.Item className="px-0">
                    <strong>Company:</strong> {contact.company}
                  </ListGroup.Item>
                )}
                {contact.jobTitle && (
                  <ListGroup.Item className="px-0">
                    <strong>Job Title:</strong> {contact.jobTitle}
                  </ListGroup.Item>
                )}
                {contact.email && (
                  <ListGroup.Item className="px-0">
                    <strong>Email:</strong> <a href={`mailto:${contact.email}`}>{contact.email}</a>
                  </ListGroup.Item>
                )}
                {contact.phone && (
                  <ListGroup.Item className="px-0">
                    <strong>Phone:</strong> <a href={`tel:${contact.phone}`}>{contact.phone}</a>
                  </ListGroup.Item>
                )}
                <ListGroup.Item className="px-0">
                  <strong>Preferred Contact:</strong> {contact.preferredContactMethod}
                </ListGroup.Item>
              </ListGroup>

              {contact.address && (contact.address.street || contact.address.city) && (
                <div className="mb-3">
                  <h6>Address</h6>
                  <address>
                    {contact.address.street && <div>{contact.address.street}</div>}
                    {contact.address.city && contact.address.state && (
                      <div>{contact.address.city}, {contact.address.state} {contact.address.zipCode}</div>
                    )}
                    {contact.address.country && <div>{contact.address.country}</div>}
                  </address>
                </div>
              )}
            </Col>

            <Col md={6}>
              <h6>Business Information</h6>
              <ListGroup variant="flush" className="mb-3">
                <ListGroup.Item className="px-0">
                  <strong>Category:</strong> <Badge bg={getCategoryColor(contact.category)}>{contact.category}</Badge>
                </ListGroup.Item>
                <ListGroup.Item className="px-0">
                  <strong>Relationship:</strong> <Badge bg={getRelationshipTypeColor(contact.relationshipType)}>{contact.relationshipType}</Badge>
                </ListGroup.Item>
                {contact.businessValue && (
                  <ListGroup.Item className="px-0">
                    <strong>Business Value:</strong> <Badge bg={getBusinessValueColor(contact.businessValue)}>{contact.businessValue}</Badge>
                  </ListGroup.Item>
                )}
                <ListGroup.Item className="px-0">
                  <strong>Status:</strong> <Badge bg={contact.isActive ? 'success' : 'secondary'}>{contact.isActive ? 'Active' : 'Inactive'}</Badge>
                </ListGroup.Item>
                {contact.totalInteractions && (
                  <ListGroup.Item className="px-0">
                    <strong>Total Interactions:</strong> {contact.totalInteractions}
                  </ListGroup.Item>
                )}
                {contact.lastContactDate && (
                  <ListGroup.Item className="px-0">
                    <strong>Last Contact:</strong> {contact.lastContactDate.toLocaleDateString()}
                    {contact.lastInteractionType && ` (${contact.lastInteractionType})`}
                  </ListGroup.Item>
                )}
              </ListGroup>
            </Col>
          </Row>

          {contact.tags.length > 0 && (
            <div className="mb-3">
              <h6>Tags</h6>
              {contact.tags.map((tag, index) => (
                <Badge key={index} bg="secondary" className="me-1 mb-1">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}

          {contact.socialLinks && Object.keys(contact.socialLinks).length > 0 && (
            <div className="mb-3">
              <h6>Social Links</h6>
              <div>
                {contact.socialLinks.linkedin && (
                  <div>
                    <strong>LinkedIn:</strong> <a href={`https://linkedin.com/in/${contact.socialLinks.linkedin}`} target="_blank" rel="noopener noreferrer">
                      {contact.socialLinks.linkedin}
                    </a>
                  </div>
                )}
                {contact.socialLinks.instagram && (
                  <div>
                    <strong>Instagram:</strong> <a href={`https://instagram.com/${contact.socialLinks.instagram.replace('@', '')}`} target="_blank" rel="noopener noreferrer">
                      {contact.socialLinks.instagram}
                    </a>
                  </div>
                )}
                {contact.socialLinks.twitter && (
                  <div>
                    <strong>Twitter:</strong> <a href={`https://twitter.com/${contact.socialLinks.twitter.replace('@', '')}`} target="_blank" rel="noopener noreferrer">
                      {contact.socialLinks.twitter}
                    </a>
                  </div>
                )}
                {contact.socialLinks.website && (
                  <div>
                    <strong>Website:</strong> <a href={contact.socialLinks.website} target="_blank" rel="noopener noreferrer">
                      {contact.socialLinks.website}
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {contact.notes && (
            <div className="mb-3">
              <h6>Notes</h6>
              <p>{contact.notes}</p>
            </div>
          )}

          <div className="mt-3 pt-3 border-top">
            <small className="text-muted">
              Added: {contact.createdAt.toLocaleDateString()} • 
              Updated: {contact.updatedAt.toLocaleDateString()}
            </small>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDetails(false)}>
            Close
          </Button>
          {contact.email && (
            <Button variant="primary" as="a" href={`mailto:${contact.email}`}>
              Send Email
            </Button>
          )}
          {onEdit && (
            <Button variant="outline-primary" onClick={() => { setShowDetails(false); onEdit(); }}>
              Edit Contact
            </Button>
          )}
        </Modal.Footer>
      </Modal>
    </>
  );
};