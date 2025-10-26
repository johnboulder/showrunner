import React from 'react';
import { Card, Badge, Button, Row, Col, ProgressBar } from 'react-bootstrap';
import type { Show, ShowCategory, ShowStatus } from '../services/showsService';

interface ShowCardProps {
  show: Show;
  onManage: (showId: string) => void;
  onEdit?: (show: Show) => void;
  onDuplicate?: (show: Show) => void;
  onArchive?: (show: Show) => void;
  showStats?: boolean;
}

export const ShowCard: React.FC<ShowCardProps> = ({
  show,
  onManage,
  onEdit,
  onDuplicate,
  onArchive,
  showStats = true
}) => {
  const getCategoryColor = (category?: ShowCategory): string => {
    switch (category) {
      case 'comedy': return 'warning';
      case 'music': return 'info';
      case 'theater': return 'success';
      case 'dance': return 'primary';
      case 'spoken_word': return 'secondary';
      case 'variety': return 'danger';
      default: return 'light';
    }
  };

  const getStatusColor = (status: ShowStatus): string => {
    switch (status) {
      case 'active': return 'success';
      case 'draft': return 'warning';
      case 'archived': return 'secondary';
      case 'cancelled': return 'danger';
      default: return 'light';
    }
  };

  const formatCurrency = (amount?: number): string => {
    if (!amount) return 'Free';
    return `$${amount.toFixed(2)}`;
  };

  const formatDuration = (minutes?: number): string => {
    if (!minutes) return 'TBD';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours === 0) return `${mins}m`;
    return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
  };

  return (
    <Card className="h-100 show-card" style={{ cursor: 'pointer' }}>
      <Card.Header className="d-flex justify-content-between align-items-center pb-2">
        <div className="d-flex gap-2 align-items-center">
          <Badge bg={getCategoryColor(show.category)}>
            {show.category?.replace('_', ' ') || 'Other'}
          </Badge>
          <Badge bg={getStatusColor(show.status)} pill>
            {show.status}
          </Badge>
        </div>
        {show.genre && (
          <small className="text-muted">{show.genre}</small>
        )}
      </Card.Header>
      
      <Card.Body className="d-flex flex-column" onClick={() => onManage(show.id)}>
        <Card.Title className="mb-2">{show.title}</Card.Title>
        
        {show.description && (
          <Card.Text className="text-muted flex-grow-1 mb-3" style={{ fontSize: '0.9rem' }}>
            {show.description.length > 120 
              ? `${show.description.substring(0, 120)}...` 
              : show.description
            }
          </Card.Text>
        )}

        {/* Show Details */}
        <div className="mb-3">
          <Row className="g-2">
            <Col xs={6}>
              <div className="d-flex justify-content-between">
                <small className="text-muted">Duration:</small>
                <small><strong>{formatDuration(show.duration_minutes)}</strong></small>
              </div>
            </Col>
            <Col xs={6}>
              <div className="d-flex justify-content-between">
                <small className="text-muted">Price:</small>
                <small><strong>{formatCurrency(show.ticket_price)}</strong></small>
              </div>
            </Col>
            <Col xs={6}>
              <div className="d-flex justify-content-between">
                <small className="text-muted">Capacity:</small>
                <small><strong>{show.max_capacity || 'TBD'}</strong></small>
              </div>
            </Col>
            <Col xs={6}>
              <div className="d-flex justify-content-between">
                <small className="text-muted">Status:</small>
                <small><strong>{show.status}</strong></small>
              </div>
            </Col>
          </Row>
        </div>

        {/* Venue Requirements */}
        {show.venue_requirements && show.venue_requirements.length > 0 && (
          <div className="mb-3">
            <small className="text-muted d-block mb-1">Requirements:</small>
            <div className="d-flex flex-wrap gap-1">
              {show.venue_requirements.slice(0, 3).map((req, index) => (
                <Badge key={index} bg="light" text="dark" style={{ fontSize: '0.7rem' }}>
                  {req}
                </Badge>
              ))}
              {show.venue_requirements.length > 3 && (
                <Badge bg="light" text="muted" style={{ fontSize: '0.7rem' }}>
                  +{show.venue_requirements.length - 3} more
                </Badge>
              )}
            </div>
          </div>
        )}

        {/* Mock Performance Stats */}
        {showStats && show.status === 'active' && (
          <div className="mb-3">
            <small className="text-muted d-block mb-1">Performance Summary:</small>
            <div className="d-flex justify-content-between mb-1">
              <small>Bookings: <strong>8</strong></small>
              <small>Revenue: <strong>$12,450</strong></small>
            </div>
            <ProgressBar 
              variant="success" 
              now={75} 
              label="75% capacity"
              style={{ height: '8px' }}
            />
          </div>
        )}

        <div className="mt-auto">
          <small className="text-muted">
            Created: {new Date(show.created_at).toLocaleDateString()}
          </small>
        </div>
      </Card.Body>

      {/* Action Buttons */}
      <Card.Footer className="bg-transparent pt-0">
        <div className="d-flex gap-2">
          <Button 
            variant="primary" 
            size="sm" 
            onClick={(e) => {
              e.stopPropagation();
              onManage(show.id);
            }}
            className="flex-grow-1"
          >
            Manage
          </Button>
          
          {onEdit && (
            <Button 
              variant="outline-secondary" 
              size="sm" 
              onClick={(e) => {
                e.stopPropagation();
                onEdit(show);
              }}
            >
              Edit
            </Button>
          )}
          
          {onDuplicate && (
            <Button 
              variant="outline-info" 
              size="sm" 
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(show);
              }}
            >
              Copy
            </Button>
          )}
          
          {onArchive && show.status !== 'archived' && (
            <Button 
              variant="outline-warning" 
              size="sm" 
              onClick={(e) => {
                e.stopPropagation();
                onArchive(show);
              }}
            >
              Archive
            </Button>
          )}
        </div>
      </Card.Footer>
    </Card>
  );
};