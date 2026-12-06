import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Container, Spinner } from 'react-bootstrap';
import { supabase } from '../../config/supabase';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Handle different types of auth callbacks
        const type = searchParams.get('type');
        const accessToken = searchParams.get('access_token');
        const refreshToken = searchParams.get('refresh_token');
        const error = searchParams.get('error');
        const errorDescription = searchParams.get('error_description');

        console.log('Auth callback received:', { type, hasAccessToken: !!accessToken, hasRefreshToken: !!refreshToken, error });

        if (error) {
          console.error('Auth callback error:', errorDescription || error);
          navigate('/login?error=auth_failed');
          return;
        }

        // Check if this is a recovery flow (either from URL type or localStorage flag)
        const isRecoveryFlow = type === 'recovery' || localStorage.getItem('recovery_session') === 'true';

        if (isRecoveryFlow && accessToken && refreshToken) {
          console.log('Processing recovery callback...');
          // This is a password recovery callback
          const { data, error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            console.error('Error setting recovery session:', sessionError);
            navigate('/login?error=recovery_failed');
          } else if (data?.session) {
            // Verify the session was set correctly
            console.log('Recovery session set successfully, redirecting to reset password page');
            localStorage.setItem('recovery_session', 'true');
            navigate('/auth/reset-password?recovery=true');
          } else {
            console.error('No session data returned');
            navigate('/login?error=recovery_failed');
          }
        } else if (accessToken && refreshToken) {
          // This is a regular auth callback (email confirmation, oauth, etc.)
          console.log('Processing regular auth callback...');
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            console.error('Error setting session:', sessionError);
            navigate('/login?error=auth_failed');
          } else {
            // Redirect to main application
            console.log('Regular session set successfully, redirecting to shows');
            navigate('/shows/producing');
          }
        } else {
          // No valid tokens found, redirect to login
          console.log('No valid tokens found, redirecting to login');
          navigate('/login');
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        navigate('/login?error=unknown');
      }
    };

    handleAuthCallback();
  }, [navigate, searchParams]);

  return (
    <Container className="d-flex justify-content-center align-items-center min-vh-100">
      <div className="text-center">
        <Spinner animation="border" role="status" />
        <p className="mt-3">Completing authentication...</p>
      </div>
    </Container>
  );
}
