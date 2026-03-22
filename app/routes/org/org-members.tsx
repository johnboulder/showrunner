import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Container, Table, Badge, Spinner, Alert } from 'react-bootstrap';
import { orgService } from '../../services/org-service';
import type { OrganizationMember, OrgInvitation } from '~/types/org-types';

export default function OrgMembers() {
  const { orgId } = useParams<{ orgId: string }>();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [invitations, setInvitations] = useState<OrgInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  if (isLoading) {
    return <Container className="mt-4"><Spinner animation="border" /></Container>;
  }

  if (error) {
    return <Container className="mt-4"><Alert variant="danger">{error}</Alert></Container>;
  }

  return (
    <Container className="mt-4">
      <h2>Organization Members</h2>

      {members.length === 0 && invitations.length === 0 ? (
        <p>No members found.</p>
      ) : (
        <>
          <Table striped bordered hover>
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {members.map(member => (
                <tr key={member.id}>
                  <td>{member.user?.email ?? member.user_id}</td>
                  <td>
                    <Badge bg={member.role === 'producer-admin' ? 'danger' : 'primary'}>
                      {member.role}
                    </Badge>
                  </td>
                </tr>
              ))}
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
                  </tr>
                </thead>
                <tbody>
                  {invitations.map(inv => (
                    <tr key={inv.id}>
                      <td>{inv.invited_email}</td>
                      <td>{inv.role}</td>
                      <td><Badge bg="warning">{inv.status}</Badge></td>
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
