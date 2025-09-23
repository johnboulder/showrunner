import React from 'react';
import { Button, Card, Container, Row, Col } from 'react-bootstrap';
import { useAuth } from '../contexts/AuthContext';

const LoginPage: React.FC = () => {
  const { signIn, isLoading } = useAuth();

  const handleSignIn = async () => {
    try {
      await signIn();
    } catch (error) {
      console.error('Login failed:', error);
    }
  };

  return (
    <Container className="d-flex justify-content-center align-items-center min-vh-100">
      <Row>
        <Col>
          <Card style={{ width: '400px' }}>
            <Card.Header className="text-center">
              <h4>Welcome to Showrunner</h4>
            </Card.Header>
            <Card.Body className="text-center">
              <Card.Text>
                Please sign in to access your account and manage your configurations.
              </Card.Text>
              <Button
                variant="primary"
                size="lg"
                onClick={handleSignIn}
                disabled={isLoading}
                className="w-100"
              >
                {isLoading ? 'Signing in...' : 'Sign In'}
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default LoginPage;
