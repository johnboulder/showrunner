import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Alert, Spinner } from 'react-bootstrap';
import { orgService } from '../../services/org-service';
import { useAuth } from '../../contexts/supabase-auth-context';

export default function AcceptInvite() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    const accept = async () => {
      if (!token) {
        setError('No invitation token provided');
        setIsProcessing(false);
        return;
      }

      const { data, error: acceptError } = await orgService.acceptInvitation(token);
      if (acceptError) {
        setError(acceptError.message);
        setIsProcessing(false);
        return;
      }

      // Redirect to the org
      navigate(data?.org_id ? `/org/${data.org_id}/settings` : '/shows');
    };

    accept();
  }, [token, isAuthenticated, authLoading, navigate]);

  if (isProcessing && !error) {
    return (
      <Container className="mt-4 text-center">
        <Spinner animation="border" className="me-2" />
        <span>Accepting invitation...</span>
      </Container>
    );
  }

  if (error) {
    return (
      <Container className="mt-4">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  return null;
}
