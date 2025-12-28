import React from 'react';
import { Card, Badge, Button, Row, Col } from 'react-bootstrap';
import type { PerformerProfile } from '../services/performer-service';

interface PerformerProfileCardProps {
  performer: PerformerProfile;
  onEdit?: () => void;
  onContact?: () => void;
  showActions?: boolean;
  compact?: boolean;
}

export const PerformerProfileCard: React.FC<PerformerProfileCardProps> = ({
  performer,
  onEdit,
  onContact,
  showActions = true,
  compact = false
}) => {
  const getExperienceColor = (level: string): string => {
    switch (level) {
      case 'expert': return 'danger';
      case 'professional': return 'primary';
      case 'intermediate': return 'warning';
      case 'beginner': return 'success';
      default: return 'secondary';
    }
  };

  const getAvailabilityColor = (status: string): string => {
    switch (status) {
      case 'available': return 'success';
      case 'busy': return 'warning';
      case 'unavailable': return 'danger';
      default: return 'secondary';
    }
  };

  return (
    <Card className={compact ? 'h-100' : 'mb-3'}>
      {performer.profileImageUrl && (
        <Card.Img 
          variant="top" 
          src={performer.profileImageUrl} 
          style={{ height: compact ? '150px' : '200px', objectFit: 'cover' }}
        />
      )}
      
      <Card.Body>
        <div className="d-flex justify-content-between align-items-start mb-2">
          <Card.Title className="mb-1">
            {performer.stageName || 'Unnamed Performer'}
          </Card.Title>
          <Badge bg={getAvailabilityColor(performer.availabilityStatus)}>
            {performer.availabilityStatus.toUpperCase()}
          </Badge>
        </div>

        <div className="mb-2">
          <Badge bg={getExperienceColor(performer.experienceLevel)} className="me-1">
            {performer.experienceLevel.toUpperCase()}
          </Badge>
          {performer.location.city && performer.location.state && (
            <small className="text-muted">
              📍 {performer.location.city}, {performer.location.state}
            </small>
          )}
        </div>

        {performer.specialties.length > 0 && (
          <div className="mb-2">
            {performer.specialties.map((specialty, index) => (
              <Badge key={index} bg="secondary" className="me-1 mb-1">
                {specialty}
              </Badge>
            ))}
          </div>
        )}

        {performer.bio && !compact && (
          <Card.Text className="text-muted small">
            {performer.bio.length > 100 ? `${performer.bio.substring(0, 100)}...` : performer.bio}
          </Card.Text>
        )}

        <div className="d-flex justify-content-between align-items-center mb-2">
          {performer.hourlyRate && (
            <span className="text-success fw-bold">
              ${performer.hourlyRate}/{performer.currency === 'USD' ? 'hr' : performer.currency}
            </span>
          )}
          
          {performer.averageRating && (
            <div className="text-warning">  
              <span>⭐ {performer.averageRating.toFixed(1)}</span>
              {performer.totalReviews && (
                <small className="text-muted"> ({performer.totalReviews})</small>
              )}
            </div>
          )}
        </div>

        {!compact && performer.socialLinks && Object.keys(performer.socialLinks).length > 0 && (
          <div className="mb-3">
            <small className="text-muted d-block mb-1">Social Links:</small>
            <div>
              {performer.socialLinks.instagram && (
                <a href={`https://instagram.com/${performer.socialLinks.instagram.replace('@', '')}`} 
                   target="_blank" rel="noopener noreferrer" className="me-2">
                  📸
                </a>
              )}
              {performer.socialLinks.twitter && (
                <a href={`https://twitter.com/${performer.socialLinks.twitter.replace('@', '')}`} 
                   target="_blank" rel="noopener noreferrer" className="me-2">
                  🐦
                </a>
              )}
              {performer.socialLinks.tiktok && (
                <a href={`https://tiktok.com/@${performer.socialLinks.tiktok.replace('@', '')}`} 
                   target="_blank" rel="noopener noreferrer" className="me-2">
                  🎵
                </a>
              )}
              {performer.socialLinks.website && (
                <a href={performer.socialLinks.website} target="_blank" rel="noopener noreferrer" className="me-2">
                  🌐
                </a>
              )}
            </div>
          </div>
        )}

        {showActions && (
          <Row>
            <Col>
              {onContact && (
                <Button variant="primary" size="sm" onClick={onContact} className="me-2">
                  Contact
                </Button>
              )}
              {onEdit && (
                <Button variant="outline-secondary" size="sm" onClick={onEdit}>
                  Edit Profile
                </Button>
              )}
            </Col>
          </Row>
        )}

        {!compact && (
          <div className="mt-3 pt-2 border-top">
            <small className="text-muted">
              Member since {performer.createdAt.toLocaleDateString()}
              {performer.isVerified && <span className="text-success ms-2">✓ Verified</span>}
            </small>
          </div>
        )}
      </Card.Body>
    </Card>
  );
};