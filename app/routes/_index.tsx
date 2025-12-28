import { Container, Row, Col, Card, Button } from 'react-bootstrap';
import { useAuth } from '../contexts/supabase-auth-context';
import { useNavigate } from 'react-router';

export default function Home() {
  const { isAuthenticated, isLoading, isRecoverySession } = useAuth();
  const navigate = useNavigate();

  const handleSignIn = () => {
    navigate('/login');
  };

  // Wait for auth to initialize to avoid UI mismatch
  if (isLoading) {
    return (
      <Container className="mt-5 text-center">
        <p>Loading...</p>
      </Container>
    );
  }

  // If user has a recovery session, redirect to password reset
  if (isRecoverySession) {
    navigate('/auth/reset-password?recovery=true');
    return null;
  }

  if (isAuthenticated) {
    return (
      <Container className="mt-5">
        <Row className="justify-content-center">
          <Col md={8}>
            <div className="text-center mb-5">
              <h1>Welcome to Showrunner</h1>
              <p className="lead">Manage your shows, schedule, and contacts all in one place.</p>
            </div>
            <Row>
              <Col md={6} className="mb-3">
                <Card>
                  <Card.Body>
                    <Card.Title>Shows</Card.Title>
                    <Card.Text>Manage and view your shows here.</Card.Text>
                    <Button variant="primary" onClick={() => navigate('/shows')}>
                      Go to Shows
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={6} className="mb-3">
                <Card>
                  <Card.Body>
                    <Card.Title>Schedule</Card.Title>
                    <Card.Text>View and manage your schedule.</Card.Text>
                    <Button variant="primary" onClick={() => navigate('/schedule')}>
                      Go to Schedule
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={6} className="mb-3">
                <Card>
                  <Card.Body>
                    <Card.Title>Contacts</Card.Title>
                    <Card.Text>Manage your contacts and connections.</Card.Text>
                    <Button variant="primary" onClick={() => navigate('/contacts')}>
                      Go to Contacts
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={6} className="mb-3">
                <Card>
                  <Card.Body>
                    <Card.Title>Profile</Card.Title>
                    <Card.Text>Manage your profile and settings.</Card.Text>
                    <Button variant="primary" onClick={() => navigate('/profile')}>
                      Go to Profile
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </Col>
        </Row>
      </Container>
    );
  }

  return (
    <Container className="mt-5">
      <Row className="justify-content-center">
        <Col md={8} className="text-center">
          <h1 className="display-4 mb-4">Welcome to Showrunner</h1>
          <p className="lead mb-4">
            The ultimate platform for managing your shows, schedule, and contacts. Sign in to get
            started and take control of your entertainment workflow.
          </p>
          <div className="mb-4">
            <h5>Features:</h5>
            <ul className="list-unstyled">
              <li>📺 Show Management</li>
              <li>📅 Schedule Planning</li>
              <li>👥 Contact Organization</li>
              <li>⚙️ Personal Configuration</li>
            </ul>
          </div>
          <Button variant="primary" size="lg" onClick={handleSignIn} disabled={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In to Get Started'}
          </Button>
        </Col>
      </Row>
    </Container>
  );
}
