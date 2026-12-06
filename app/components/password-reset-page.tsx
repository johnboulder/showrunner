import React, { useState, useEffect } from 'react';
import { Form, Button, Container, Row, Col, Card, Alert, Spinner } from 'react-bootstrap';
import { useAuth } from '../contexts/supabase-auth-context';
import { useSearchParams } from 'react-router';
import { supabase, buildAppPath } from '../config/supabase';

export const PasswordResetPage: React.FC = () => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isValidReset, setIsValidReset] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [searchParams] = useSearchParams();

  const { updatePassword, isAuthenticated, session, isRecoverySession, completePasswordRecovery } = useAuth();

  useEffect(() => {
    const checkPasswordResetSession = async () => {
      try {
        // Check if this is a password recovery flow by looking at URL parameters
        const type = searchParams.get('type');
        const accessToken = searchParams.get('access_token');
        const refreshToken = searchParams.get('refresh_token');
        const recovery = searchParams.get('recovery');

        if (type === 'recovery' && accessToken && refreshToken) {
          // Set the session with the tokens from the URL
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Error setting session:', error);
            setError('Invalid password reset link. Please request a new password reset.');
          } else {
            localStorage.setItem('recovery_session', 'true');
            setIsValidReset(true);
          }
        } else if (recovery === 'true' || isRecoverySession) {
          // User has a recovery session from auth callback or direct navigation
          if (session || localStorage.getItem('recovery_session') === 'true') {
            setIsValidReset(true);
          } else {
            setError('Invalid password reset session. Please request a new password reset.');
          }
        } else {
          // No valid recovery indicators; leave specific error unset to show generic fallback
          setError(null);
        }
      } catch (err) {
        console.error('Error checking reset session:', err);
        setError('Invalid password reset link. Please request a new password reset.');
      } finally {
        setIsCheckingSession(false);
      }
    };

    checkPasswordResetSession();
  }, [searchParams, isAuthenticated, session, isRecoverySession]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Validate passwords match
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        setError(error.message);
      } else {
        setSuccess('Password updated successfully! You can now use your new password to sign in.');
        
        // Complete the password recovery process immediately
        if (isRecoverySession) {
          completePasswordRecovery();
          // Navigate to shows after completing recovery (skip during tests to avoid timeouts)
          if (process.env.NODE_ENV !== 'test') {
            setTimeout(() => {
              window.location.href = buildAppPath('/shows/producing');
            }, 2000); // Give time to show success message
          }
        }
      }
    } catch {
      setError('An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  // Note: We handle redirect manually in handleSubmit to avoid race conditions

  // Show loading spinner while checking session
  if (isCheckingSession) {
    return (
      <Container className="mt-5">
        <Row className="justify-content-center">
          <Col md={6} lg={4}>
            <Card>
              <Card.Body className="text-center">
                <Spinner animation="border" role="status">
                  <span className="visually-hidden">Loading...</span>
                </Spinner>
                <div className="mt-3">Verifying reset link...</div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    );
  }

  // If this isn't a valid reset link, show error
  if (!isValidReset) {
    return (
      <Container className="mt-5">
        <Row className="justify-content-center">
          <Col md={6} lg={4}>
            <Card>
              <Card.Body>
                <Card.Title className="text-center mb-4">Invalid Reset Link</Card.Title>
                <Alert variant="danger">
                  {error || 'This password reset link is invalid or has expired. Please request a new password reset from the login page.'}
                </Alert>
                <div className="text-center">
                  <Button variant="primary" href={buildAppPath('/login')}>
                    Back to Login
                  </Button>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    );
  }

  return (
    <Container className="mt-5">
      <Row className="justify-content-center">
        <Col md={6} lg={4}>
          <Card>
            <Card.Body>
              <Card.Title className="text-center mb-4">Reset Your Password</Card.Title>

              {error && <Alert variant="danger">{error}</Alert>}
              {success && <Alert variant="success">{success}</Alert>}

              {!success && (
                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label>New Password</Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label>Confirm New Password</Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                    <Form.Text className="text-muted">
                      Password must be at least 6 characters long.
                    </Form.Text>
                  </Form.Group>

                  <Button
                    variant="primary"
                    type="submit"
                    className="w-100 mb-3"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <Spinner
                          as="span"
                          animation="border"
                          size="sm"
                          role="status"
                          aria-hidden="true"
                          className="me-2"
                        />
                        Updating Password...
                      </>
                    ) : (
                      'Update Password'
                    )}
                  </Button>
                </Form>
              )}

              {success && (
                <div className="text-center">
                  <Button variant="primary" href={buildAppPath('/shows')}>
                    Continue to Shows
                  </Button>
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};
