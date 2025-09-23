import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { getCurrentUser } from 'aws-amplify/auth';
import { Container, Spinner } from 'react-bootstrap';

export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // This will handle the OAuth callback
        await getCurrentUser();
        // Redirect to the main application
        navigate('/shows');
      } catch (error) {
        console.error('Auth callback error:', error);
        // Redirect to home on error
        navigate('/');
      }
    };

    handleAuthCallback();
  }, [navigate]);

  return (
    <Container className="d-flex justify-content-center align-items-center min-vh-100">
      <div className="text-center">
        <Spinner animation="border" role="status" />
        <p className="mt-3">Completing sign in...</p>
      </div>
    </Container>
  );
}
