import { Container, Row, Col, Button } from 'react-bootstrap';
import { useAuth } from '../contexts/supabase-auth-context';
import { useRole } from '../contexts/role-context';
import { getShowsNavTarget } from '../utils/shows-nav';
import { Navigate, useNavigate } from 'react-router';

export default function Home() {
  const { isAuthenticated, isLoading, isRecoverySession } = useAuth();
  const { isProducer, isPerformer } = useRole();
  const navigate = useNavigate();

  const handleSignIn = () => {
    navigate('/login');
  };

  if (isLoading) {
    return (
      <Container className="mt-5 text-center">
        <p>Loading...</p>
      </Container>
    );
  }

  if (isRecoverySession) {
    navigate('/auth/reset-password?recovery=true');
    return null;
  }

  if (isAuthenticated) {
    return <Navigate to={getShowsNavTarget(isProducer, isPerformer)} replace />;
  }

  return (
    <Container className="mt-5">
      <Row className="justify-content-center">
        <Col md={8} className="text-center">
          <h1 className="display-4 mb-4">Welcome to Showrunner</h1>
          <p className="lead mb-4">
            Plan show lineups, track stage times, and monitor performer booking history in one compact schedule.
          </p>
          <Button variant="primary" size="lg" onClick={handleSignIn} disabled={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In to Get Started'}
          </Button>
        </Col>
      </Row>
    </Container>
  );
}
