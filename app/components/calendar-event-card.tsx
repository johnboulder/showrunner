import React, { useState } from 'react';
import { Card, Badge, Button, Modal, Row, Col, Form } from 'react-bootstrap';
import type { ShowEvent } from '../services/calendar-service';

interface CalendarEventCardProps {
  event: ShowEvent;
  onEdit?: () => void;
  onDelete?: () => void;
  onViewDetails?: () => void;
  compact?: boolean;
}

export const CalendarEventCard: React.FC<CalendarEventCardProps> = ({
  event,
  onEdit,
  onDelete,
  onViewDetails,
  compact = false
}) => {
  const [showDetails, setShowDetails] = useState(false);

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'confirmed': return 'success';
      case 'draft': return 'warning';
      case 'cancelled': return 'danger';
      case 'completed': return 'info';
      default: return 'secondary';
    }
  };

  const getEventTypeColor = (type: string): string => {
    switch (type) {
      case 'show': return 'primary';
      case 'rehearsal': return 'warning';
      case 'meeting': return 'info';
      case 'availability_block': return 'secondary';
      default: return 'secondary';
    }
  };

  const formatDateTime = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  const formatDuration = (): string => {
    const duration = event.endTime.getTime() - event.startTime.getTime();
    const hours = Math.floor(duration / (1000 * 60 * 60));
    const minutes = Math.floor((duration % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours === 0) return `${minutes}min`;
    if (minutes === 0) return `${hours}h`;
    return `${hours}h ${minutes}min`;
  };

  const totalFees = event.performers?.reduce((sum, p) => sum + (p.fee || 0), 0) || 0;

  return (
    <>
      <Card className={`mb-3 ${compact ? 'h-100' : ''}`} 
            style={{ borderLeft: `4px solid var(--bs-${getEventTypeColor(event.eventType)})` }}>
        <Card.Body>
          <div className="d-flex justify-content-between align-items-start mb-2">
            <Card.Title className="mb-1 h6">
              {event.title}
            </Card.Title>
            <div>
              <Badge bg={getStatusColor(event.status)} className="me-1">
                {event.status.toUpperCase()}
              </Badge>
              <Badge bg={getEventTypeColor(event.eventType)}>
                {event.eventType.toUpperCase()}
              </Badge>
            </div>
          </div>

          <div className="text-muted small mb-2">
            <div>📅 {formatDateTime(event.startTime)}</div>
            <div>⏱️ {formatDuration()}</div>
            {event.venueName && (
              <div>📍 {event.venueName}</div>
            )}
          </div>

          {event.performers && event.performers.length > 0 && (
            <div className="mb-2">
              <small className="text-muted d-block">Performers:</small>
              {event.performers.map((performer, index) => (
                <Badge key={index} bg="secondary" className="me-1 mb-1">
                  {performer.stageName || performer.performerName}
                  {performer.role !== 'main' && ` (${performer.role})`}
                </Badge>
              ))}
            </div>
          )}

          {event.tags.length > 0 && !compact && (
            <div className="mb-2">
              {event.tags.slice(0, 3).map((tag, index) => (
                <Badge key={index} bg="light" text="dark" className="me-1">
                  #{tag}
                </Badge>
              ))}
              {event.tags.length > 3 && (
                <Badge bg="light" text="dark">
                  +{event.tags.length - 3} more
                </Badge>
              )}
            </div>
          )}

          <div className="d-flex justify-content-between align-items-center mb-2">
            {event.ticketPrice && event.ticketPrice > 0 ? (
              <span className="text-success fw-bold">
                ${event.ticketPrice}/ticket
              </span>
            ) : (
              <span className="text-muted">Private Event</span>
            )}
            
            {totalFees > 0 && (
              <span className="text-info small">
                Fees: ${totalFees}
              </span>
            )}
          </div>

          {event.maxCapacity && (
            <div className="mb-2">
              <small className="text-muted">
                Capacity: {event.currentBookings || 0}/{event.maxCapacity}
              </small>
              {event.currentBookings && event.maxCapacity && (
                <div className="progress mt-1" style={{ height: '4px' }}>
                  <div 
                    className="progress-bar" 
                    role="progressbar"
                    aria-valuenow={(event.currentBookings / event.maxCapacity) * 100}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{ width: `${(event.currentBookings / event.maxCapacity) * 100}%` }}
                  />
                </div>
              )}
            </div>
          )}

          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-primary" onClick={() => setShowDetails(true)}>
              Details
            </Button>
            {onEdit && (
              <Button size="sm" variant="outline-secondary" onClick={onEdit}>
                Edit
              </Button>
            )}
            {onDelete && (
              <Button size="sm" variant="outline-danger" onClick={onDelete}>
                Delete
              </Button>
            )}
          </div>
        </Card.Body>
      </Card>

      {/* Details Modal */}
      <Modal show={showDetails} onHide={() => setShowDetails(false)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title as="h4">{event.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row>
            <Col md={6}>
              <h6>Event Details</h6>
              <p><strong>Type:</strong> <Badge bg={getEventTypeColor(event.eventType)}>{event.eventType}</Badge></p>
              <p><strong>Status:</strong> <Badge bg={getStatusColor(event.status)}>{event.status}</Badge></p>
              <p><strong>Start:</strong> {event.startTime.toLocaleString()}</p>
              <p><strong>End:</strong> {event.endTime.toLocaleString()}</p>
              <p><strong>Duration:</strong> {formatDuration()}</p>
              
              {event.description && (
                <div>
                  <strong>Description:</strong>
                  <p>{event.description}</p>
                </div>
              )}
            </Col>
            
            <Col md={6}>
              {event.venueName && (
                <div className="mb-3">
                  <h6>Venue</h6>
                  <p><strong>{event.venueName}</strong></p>
                  {event.venueAddress && <p>{event.venueAddress}</p>}
                </div>
              )}

              {event.performers && event.performers.length > 0 && (
                <div className="mb-3">
                  <h6>Performers</h6>
                  {event.performers.map((performer, index) => (
                    <div key={index} className="mb-2">
                      <strong>{performer.stageName || performer.performerName}</strong>
                      <br />
                      <small className="text-muted">
                        {performer.role} • {performer.status}
                        {performer.fee && ` • $${performer.fee}`}
                      </small>
                      {performer.notes && (
                        <div>
                          <small>{performer.notes}</small>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {(event.ticketPrice || event.maxCapacity) && (
                <div className="mb-3">
                  <h6>Booking Info</h6>
                  {event.ticketPrice && (
                    <p><strong>Ticket Price:</strong> ${event.ticketPrice}</p>
                  )}
                  {event.maxCapacity && (
                    <p><strong>Capacity:</strong> {event.currentBookings || 0}/{event.maxCapacity}</p>
                  )}
                </div>
              )}
            </Col>
          </Row>

          {event.tags.length > 0 && (
            <div className="mb-3">
              <h6>Tags</h6>
              {event.tags.map((tag, index) => (
                <Badge key={index} bg="secondary" className="me-1 mb-1">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}

          {event.notes && (
            <div>
              <h6>Notes</h6>
              <p>{event.notes}</p>
            </div>
          )}

          <div className="mt-3 pt-3 border-top">
            <small className="text-muted">
              Created: {event.createdAt.toLocaleString()} • 
              Updated: {event.updatedAt.toLocaleString()}
            </small>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDetails(false)}>
            Close
          </Button>
          {onEdit && (
            <Button variant="primary" onClick={() => { setShowDetails(false); onEdit(); }}>
              Edit Event
            </Button>
          )}
        </Modal.Footer>
      </Modal>
    </>
  );
};