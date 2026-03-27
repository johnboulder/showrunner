import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { Container } from 'react-bootstrap';
import type { ActionFunctionArgs } from 'react-router';
import { Resend } from 'resend';
import { ProtectedRoute } from '../../components/protected-route';
import { useRole } from '../../contexts/role-context';
import { orgService } from '../../services/org-service';
import { MemberList } from './manage/components/member-list';
import { RoleAssignmentControl } from './manage/components/role-assignment-control';
import { ManageInviteModal } from './manage/components/manage-invite-modal';
import { AddUserForm } from './manage/components/add-user-form';
import type { OrganizationMember, OrgInvitation, OrgRole } from '~/types/org-types';

// --- Server Action ---

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const actionType = formData.get('actionType') as string;
  const orgId = formData.get('orgId') as string;
  const userId = formData.get('userId') as string;

  if (!userId) {
    return { error: 'Not authenticated' };
  }

  const { data: members } = await orgService.getOrgMembers(orgId);
  const currentMember = members?.find(m => m.user_id === userId);
  if (!currentMember || currentMember.role !== 'producer-admin') {
    return { error: 'Access denied: you must be an organization admin' };
  }

  if (actionType === 'update-role') {
    const memberId = formData.get('memberId') as string;
    const role = formData.get('role') as OrgRole;
    const { data, error } = await orgService.updateMemberRole(memberId, role);
    if (error) {
      const msg = (error.message as string) ?? '';
      if (msg.includes('check_last_admin_constraint')) {
        return { error: 'Cannot remove the last admin from the organization.' };
      }
      return { error: msg };
    }
    return { data };
  }

  if (actionType === 'manage-invite') {
    const invitationId = formData.get('invitationId') as string;
    const inviteAction = formData.get('inviteAction') as 'resend' | 'revoke';

    if (inviteAction === 'revoke') {
      const { error } = await orgService.revokeInvitation(invitationId);
      return error ? { error: error.message } : { data: null };
    }

    if (inviteAction === 'resend') {
      const { data: updatedInvitation, error } = await orgService.resendInvitation(invitationId);
      if (error || !updatedInvitation) return { error: error?.message ?? 'Failed to resend' };

      const resend = new Resend(process.env.RESEND_API_KEY);
      const appUrl = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173';
      await resend.emails.send({
        from: 'noreply@showrunner.app',
        to: updatedInvitation.invited_email,
        subject: 'Invitation resent: join your organization',
        html: `<p>You have been invited. <a href="${appUrl}/invite/${updatedInvitation.token}">Accept Invitation</a></p>`,
      });
      return { data: updatedInvitation };
    }
  }

  if (actionType === 'invite-member') {
    const email = formData.get('email') as string;
    const { data: existingUserId } = await orgService.getUserIdByEmail(email);

    if (existingUserId) {
      const { data, error } = await orgService.addExistingMember(orgId, existingUserId, userId);
      if (error) {
        const msg = (error.message as string) ?? '';
        if (msg.includes('duplicate key') || msg.includes('unique constraint')) {
          return { error: `${email} is already a member of this organization.` };
        }
        return { error: msg };
      }
      return { data };
    }

    const { data: invitation, error } = await orgService.inviteMember({ org_id: orgId, email, role: 'producer-user' });
    if (error) {
      const msg = (error.message as string) ?? '';
      if (msg.includes('pending invitation')) {
        return { error: `A pending invitation already exists for ${email}.` };
      }
      return { error: msg };
    }
    if (!invitation) return { error: 'Failed to create invitation' };

    const resend = new Resend(process.env.RESEND_API_KEY);
    const appUrl = import.meta.env.VITE_APP_URL ?? 'http://localhost:5173';
    await resend.emails.send({
      from: 'noreply@showrunner.app',
      to: email,
      subject: 'You have been invited to join an organization',
      html: `<p>You have been invited to join an organization. <a href="${appUrl}/invite/${invitation.token}">Accept Invitation</a></p>`,
    });
    return { data: invitation };
  }

  return { error: 'Unknown action type' };
}

// --- Route Component ---

export default function OrgMembers() {
  const { orgId } = useParams<{ orgId: string }>();
  const { orgMemberships } = useRole();
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [invitations, setInvitations] = useState<OrgInvitation[]>([]);
  const [selectedMember, setSelectedMember] = useState<OrganizationMember | null>(null);
  const [selectedInvitation, setSelectedInvitation] = useState<OrgInvitation | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!orgId) return;
    Promise.all([
      orgService.getOrgMembers(orgId),
      orgService.getPendingInvitations(orgId),
    ]).then(([membersResult, invitationsResult]) => {
      if (membersResult.data) setMembers(membersResult.data);
      if (invitationsResult.data) setInvitations(invitationsResult.data);
    });
  }, [orgId]);

  const handleRoleChange = async (role: OrgRole) => {
    if (!selectedMember) return;
    const { error } = await orgService.updateMemberRole(selectedMember.id, role);
    if (error) return;
    setMembers(prev => prev.map(m => m.id === selectedMember.id ? { ...m, role } : m));
    setSelectedMember(null);
  };

  const handleRevokeInvitation = async () => {
    if (!selectedInvitation) return;
    const { error } = await orgService.revokeInvitation(selectedInvitation.id);
    if (error) return;
    setInvitations(prev => prev.filter(i => i.id !== selectedInvitation.id));
    setSelectedInvitation(null);
  };

  const handleResendInvitation = async () => {
    if (!selectedInvitation) return;
    await orgService.resendInvitation(selectedInvitation.id);
    setSelectedInvitation(null);
  };

  const handleInviteSubmit = async (email: string) => {
    if (!orgId) return;
    setInviteFeedback(undefined);
    const { data: existingUserId } = await orgService.getUserIdByEmail(email);
    const adminMember = members.find(m => m.role === 'producer-admin');
    const invitedBy = adminMember?.user_id ?? '';

    if (existingUserId) {
      const { data, error } = await orgService.addExistingMember(orgId, existingUserId, invitedBy);
      if (error) {
        const msg = (error.message as string) ?? '';
        setInviteFeedback(
          msg.includes('duplicate key') || msg.includes('unique constraint')
            ? `${email} is already a member of this organization.`
            : msg,
        );
        return;
      }
      if (data) setMembers(prev => [...prev, data]);
      setInviteFeedback('Member added successfully.');
    } else {
      const { data: invitation, error } = await orgService.inviteMember({ org_id: orgId, email, role: 'producer-user' });
      if (error) {
        setInviteFeedback(error.message);
        return;
      }
      if (invitation) setInvitations(prev => [...prev, invitation]);
      setInviteFeedback('Invitation sent successfully.');
    }
  };

  const currentUserId = members.find(m => m.role === 'producer-admin')?.user_id ?? '';
  const isSelectedMemberLastAdmin =
    selectedMember?.role === 'producer-admin' &&
    members.filter(m => m.role === 'producer-admin').length === 1;
  const isSelectedInvitationExpired = selectedInvitation
    ? new Date(selectedInvitation.expires_at) < new Date()
    : false;

  return (
    <ProtectedRoute
      customAccessCheck={() =>
        orgMemberships.some(m => m.orgId === orgId && m.role === 'producer-admin')
      }
      redirectOnDenied="/"
      accessDeniedMessage="You must be an organization admin to access this page."
    >
      <Container className="mt-4">
        <h2>Organization Members</h2>
        <AddUserForm onSubmit={handleInviteSubmit} feedback={inviteFeedback} />
        <MemberList
          members={members}
          invitations={invitations}
          currentUserId={currentUserId}
          onManageMember={setSelectedMember}
          onManageInvitation={setSelectedInvitation}
        />
        {selectedMember && (
          <RoleAssignmentControl
            currentRole={selectedMember.role}
            isLastAdmin={isSelectedMemberLastAdmin}
            onRoleChange={handleRoleChange}
          />
        )}
        {selectedInvitation && (
          <ManageInviteModal
            invitation={selectedInvitation}
            isExpired={isSelectedInvitationExpired}
            show={true}
            onResend={handleResendInvitation}
            onRevoke={handleRevokeInvitation}
            onClose={() => setSelectedInvitation(null)}
          />
        )}
      </Container>
    </ProtectedRoute>
  );
}

