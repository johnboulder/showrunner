import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Container, Table, Badge, Spinner, Alert, Form, Button, InputGroup, Card } from 'react-bootstrap';
import { ProtectedRoute } from '../../components/protected-route';
import { useRole } from '../../contexts/role-context';
import { useAuth } from '../../contexts/supabase-auth-context';
import { orgService } from '../../services/org-service';
import type { OrganizationMember, OrgInvitation, OrgRole } from '~/types/org-types';

export default function OrgMembers() {
  const { orgId } = useParams<{ orgId: string }>();
  const { isAdmin, orgMemberships } = useRole();
  const { user: currentUser } = useAuth();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [invitations, setInvitations] = useState<OrgInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('producer-user');
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isMemberOrAdmin =
    isAdmin || (!!orgId && orgMemberships.some((m) => m.orgId === orgId));
  const canManageOrg =
    isAdmin ||
    (!!orgId && orgMemberships.some((m) => m.orgId === orgId && m.role === 'producer-admin'));

  useEffect(() => {
    const load = async () => {
      if (!orgId) return;
      const [membersResult, invitationsResult] = await Promise.all([
        orgService.getOrgMembers(orgId),
        orgService.getPendingInvitations(orgId),
      ]);

      if (membersResult.error) {
        setError(membersResult.error.message);
      } else {
        setMembers(membersResult.data ?? []);
      }

      if (!invitationsResult.error) {
        setInvitations(invitationsResult.data ?? []);
      }

      setIsLoading(false);
    };
    load();
  }, [orgId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgId || !inviteEmail.trim()) return;
    setIsSubmitting(true);
    setActionError(null);
    setActionSuccess(null);
    setGeneratedInviteLink(null);

    const { data, error: inviteError } = await orgService.inviteMember({
      org_id: orgId,
      email: inviteEmail.trim(),
      role: inviteRole,
    });

    if (inviteError || !data) {
      setActionError(inviteError?.message ?? 'Failed to send invitation');
    } else {
      setInviteEmail('');
      setGeneratedInviteLink(`${window.location.origin}/invite/${data.token}`);
      setActionSuccess(`Invitation created for ${data.invited_email}`);
      const invRes = await orgService.getPendingInvitations(orgId);
      if (!invRes.error) {
        setInvitations(invRes.data ?? []);
      }
    }
    setIsSubmitting(false);
  };

  const handleRoleChange = async (memberId: string, nextRole: OrgRole) => {
    setActionError(null);
    setActionSuccess(null);
    const { data, error: roleError } = await orgService.updateMemberRole(memberId, nextRole);
    if (roleError) {
      setActionError(roleError.message);
    } else if (data) {
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, role: data.role } : m))
      );
      setActionSuccess('Member role updated.');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    setActionError(null);
    setActionSuccess(null);
    const { error: removeError } = await orgService.removeMember(memberId);
    if (removeError) {
      setActionError(removeError.message);
    } else {
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      setActionSuccess('Member removed.');
    }
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    setActionError(null);
    setActionSuccess(null);
    const { error: revokeError } = await orgService.revokeInvitation(invitationId);
    if (revokeError) {
      setActionError(revokeError.message);
    } else {
      setInvitations((prev) => prev.filter((inv) => inv.id !== invitationId));
      setActionSuccess('Invitation revoked.');
    }
  };

  let content: React.ReactNode;
  if (isLoading) {
    content = <Container className="mt-4"><Spinner animation="border" /></Container>;
  } else if (error) {
    content = <Container className="mt-4"><Alert variant="danger">{error}</Alert></Container>;
  } else {
    content = (
      <Container className="mt-4">
        <h2>Organization Members</h2>

        {actionError && (
          <Alert variant="danger" dismissible onClose={() => setActionError(null)}>
            {actionError}
          </Alert>
        )}
        {actionSuccess && (
          <Alert variant="success" dismissible onClose={() => setActionSuccess(null)}>
            {actionSuccess}
          </Alert>
        )}

        {canManageOrg && (
          <Card className="mb-4">
            <Card.Header>Invite Member</Card.Header>
            <Card.Body>
              <Form onSubmit={handleInvite} className="d-flex gap-2 flex-wrap align-items-center">
                <Form.Control
                  type="email"
                  placeholder="Invite by email..."
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                  style={{ maxWidth: '300px' }}
                />
                <Form.Select
                  aria-label="Invitation role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                  style={{ maxWidth: '180px' }}
                >
                  <option value="producer-user">producer-user</option>
                  <option value="producer-admin">producer-admin</option>
                </Form.Select>
                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  Send Invite
                </Button>
              </Form>
              {generatedInviteLink && (
                <InputGroup className="mt-3">
                  <InputGroup.Text>Invite Link</InputGroup.Text>
                  <Form.Control readOnly value={generatedInviteLink} />
                </InputGroup>
              )}
            </Card.Body>
          </Card>
        )}

        {members.length === 0 && invitations.length === 0 ? (
          <p>No members found.</p>
        ) : (
          <>
            <Table striped bordered hover>
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Role</th>
                  {canManageOrg && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const isSelf = member.user_id === currentUser?.id;
                  return (
                    <tr key={member.id}>
                      <td>{member.user?.email ?? member.user_id}</td>
                      <td>
                        {canManageOrg ? (
                          <Form.Select
                            size="sm"
                            aria-label={`Role for ${member.user?.email ?? member.user_id}`}
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(member.id, e.target.value as OrgRole)
                            }
                            style={{ maxWidth: '180px' }}
                          >
                            <option value="producer-user">producer-user</option>
                            <option value="producer-admin">producer-admin</option>
                          </Form.Select>
                        ) : (
                          <Badge bg={member.role === 'producer-admin' ? 'danger' : 'primary'}>
                            {member.role}
                          </Badge>
                        )}
                      </td>
                      {canManageOrg && (
                        <td>
                          {!isSelf && (
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() => handleRemoveMember(member.id)}
                            >
                              Remove
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </Table>

            {invitations.length > 0 && (
              <>
                <h4>Pending Invitations</h4>
                <Table striped bordered>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      {canManageOrg && <th>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {invitations.map((inv) => (
                      <tr key={inv.id}>
                        <td>{inv.invited_email}</td>
                        <td>{inv.role}</td>
                        <td><Badge bg="warning">{inv.status}</Badge></td>
                        {canManageOrg && (
                          <td>
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() => handleRevokeInvitation(inv.id)}
                            >
                              Revoke
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </>
            )}
          </>
        )}
      </Container>
    );
  }

  return (
    <ProtectedRoute
      customAccessCheck={() => isMemberOrAdmin}
      accessDeniedMessage="You don't have permission to view this organization's members."
    >
      {content}
    </ProtectedRoute>
  );
}
