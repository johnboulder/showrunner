import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { Container, Alert, Spinner } from 'react-bootstrap';
import { Auth } from '@supabase/auth-ui-react';
import { orgService } from '../../services/org-service';
import { supabase } from '../../config/supabase';
import { useAuth } from '../../contexts/supabase-auth-context';
import type { OrgInvitation } from '~/types/org-types';

type InviteState = 'loading' | 'invalid' | 'show-auth' | 'accepting' | 'error';

export default function AcceptInvite() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading, user } = useAuth();
  const [state, setState] = useState<InviteState>('loading');
  const [error, setError] = useState<string | null>(null);
  const [invitation, setInvitation] = useState<OrgInvitation | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      setError('No invitation token provided');
      setState('error');
      return;
    }

    const validate = async () => {
      const { data: inv } = await orgService.getInvitationByToken(token);
      if (!inv) {
        setState('invalid');
        return;
      }
      setInvitation(inv);

      if (!isAuthenticated || !user) {
        setState('show-auth');
        return;
      }

      setState('accepting');
      const { data, error: acceptError } = await orgService.acceptInvitation(token);
      if (acceptError) {
        setError(acceptError.message);
        setState('error');
        return;
      }
      navigate(data?.org_id ? `/org/${data.org_id}/settings` : '/shows');
    };

    validate();
  }, [token, isAuthenticated, authLoading, user, navigate]);

  if (state === 'loading' || state === 'accepting') {
    return (
      <Container className="mt-4 text-center">
        <Spinner animation="border" className="me-2" />
        <span>Accepting invitation...</span>
      </Container>
    );
  }

  if (state === 'invalid') {
    return (
      <Container className="mt-4">
        <Alert variant="danger">
          This invitation link is invalid, expired, or has already been used.
        </Alert>
      </Container>
    );
  }

  if (state === 'error') {
    return (
      <Container className="mt-4">
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  if (state === 'show-auth') {
    return (
      <Container className="mt-4">
        <Alert variant="info" className="mb-3">
          Sign in or create an account to accept your invitation
          {invitation ? ` to join ${invitation.org_id}` : ''}.
        </Alert>
        <Auth supabaseClient={supabase} />
      </Container>
    );
  }

  return null;
}

