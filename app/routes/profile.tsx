import type { MetaFunction } from 'react-router';
import { ProtectedRoute } from '../components/protected-route';
import { useAuth } from '../contexts/supabase-auth-context';
import { useRole } from '../contexts/role-context';
import { Container, Row, Col, Card, Badge } from 'react-bootstrap';

export const meta: MetaFunction = () => {
  return [{ title: 'Profile - Showrunner' }, { name: 'description', content: 'User profile page' }];
};

function Profile() {
  const { user } = useAuth();
  const { role, isAdmin, isModerator, isProducer, isPerformer } = useRole();

  const getRoleVariant = () => {
    switch (role) {
      case 'admin': return 'danger';
      case 'moderator': return 'warning';
      case 'producer': return 'success';
      case 'performer': return 'info';
      default: return 'secondary';
    }
  };

  const getRoleDisplayName = () => {
    return role.charAt(0).toUpperCase() + role.slice(1);
  };

  return (
    <ProtectedRoute>
      <Container className="py-4">
        <Row>
          <Col md={8} className="mx-auto">
            <Card>
              <Card.Header>
                <h2>User Profile</h2>
              </Card.Header>
              <Card.Body>
                <Row className="mb-4">
                  <Col md={6}>
                    <h5>Account Information</h5>
                    <p><strong>Email:</strong> {user?.email || 'Not available'}</p>
                    <p><strong>User ID:</strong> <code>{user?.id || 'Not available'}</code></p>
                    <p><strong>Authentication:</strong> <Badge bg="success">Supabase</Badge></p>
                  </Col>
                  <Col md={6}>
                    <h5>Role & Permissions</h5>
                    <p><strong>Current Role:</strong> <Badge bg={getRoleVariant()}>{getRoleDisplayName()}</Badge></p>
                    <div className="mt-3">
                      <h6>Role Capabilities:</h6>
                      <ul className="list-unstyled">
                        <li> <strong>Admin Access:</strong> {isAdmin ? ' Yes' : ' No'}</li>
                        <li> <strong>Moderator Access:</strong> {isModerator ? ' Yes' : ' No'}</li>
                        <li> <strong>Producer Access:</strong> {isProducer ? ' Yes' : ' No'}</li>
                        <li> <strong>Performer Access:</strong> {isPerformer ? ' Yes' : ' No'}</li>
                      </ul>
                    </div>
                  </Col>
                </Row>
                
                <hr />
                
                <div className="text-center">
                  <h6 className="text-muted">Showrunner Profile System</h6>
                  <p className="text-muted small">
                    This profile page displays your account information and current role permissions. 
                    Role assignments are managed by administrators through the user management system.
                  </p>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </ProtectedRoute>
  );
}

export default Profile;
