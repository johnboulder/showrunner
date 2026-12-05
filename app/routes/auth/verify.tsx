import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Container, Spinner } from 'react-bootstrap';
import { buildAppUrl } from '../../config/supabase';

export default function AuthVerify() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const handleVerification = () => {
      // Get all parameters from the URL
      const type = searchParams.get('type');
      const token = searchParams.get('token');
      const redirectTo = searchParams.get('redirect_to');
      
      console.log('Auth verify received:', { type, hasToken: !!token, redirectTo });

      if (type === 'recovery') {
        console.log('Password recovery verification detected');
        // Set recovery flag immediately when we detect recovery type
        localStorage.setItem('recovery_session', 'true');
        
        // Redirect to callback with recovery parameter to continue the flow
        const callbackUrl = new URL(buildAppUrl('/auth/callback'));

        // Pass through all the current URL parameters to the callback
        searchParams.forEach((value, key) => {
          callbackUrl.searchParams.set(key, value);
        });
        
        console.log('Redirecting to callback:', callbackUrl.toString());
        window.location.href = callbackUrl.toString();
      } else if (type === 'signup') {
        console.log('Email confirmation verification detected');
        // For signup verification, continue to callback normally
        const callbackUrl = new URL(buildAppUrl('/auth/callback'));
        searchParams.forEach((value, key) => {
          callbackUrl.searchParams.set(key, value);
        });
        window.location.href = callbackUrl.toString();
      } else {
        console.log('Unknown verification type, redirecting to login');
        navigate('/login?error=unknown_verification');
      }
    };

    handleVerification();
  }, [navigate, searchParams]);

  return (
    <Container className="d-flex justify-content-center align-items-center min-vh-100">
      <div className="text-center">
        <Spinner animation="border" role="status" />
        <p className="mt-3">Verifying...</p>
      </div>
    </Container>
  );
}