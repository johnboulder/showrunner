import React from 'react';
import { Card, Badge, Button } from 'react-bootstrap';
import type { Show, ShowStatus } from '../services/showsService';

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
  const getStatusColor = (status: ShowStatus): string => {
    switch (status) {
      case 'active': return 'success';
      case 'draft': return 'warning';
      case 'archived': return 'secondary';
      case 'cancelled': return 'danger';
      default: return 'light';
    }
  };

  return (
    <Card className="h-100 show-card" style={{ cursor: 'pointer' }}>
      <Card.Header className="d-flex justify-content-between align-items-center pb-2">
        <div className="d-flex gap-2 align-items-center">
          <Badge bg={getStatusColor(show.status)} pill>
            {show.status}
          </Badge>
        </div>
      </Card.Header>
      
      <Card.Body className="d-flex flex-column" onClick={() => onManage(show.id)}>
        <Card.Title className="mb-2">{show.title}</Card.Title>
        
        {show.notes && (
          <Card.Text className="text-muted flex-grow-1 mb-3" style={{ fontSize: '0.9rem' }}>
            {show.notes.length > 120 
              ? `${show.notes.substring(0, 120)}...` 
              : show.notes
            }
          </Card.Text>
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