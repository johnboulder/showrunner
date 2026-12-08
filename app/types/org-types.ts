// Organization-scoped types for 006-org-producer-roles

// --- Role types ---

export type GlobalRole = 'admin' | 'moderator' | 'producer' | 'performer';

export type OrgRole = 'producer-admin' | 'producer-user';

export interface OrgMembership {
  orgId: string;
  orgName: string;
  role: OrgRole;
}

export interface UserRoleSet {
  globalRoles: GlobalRole[];
  orgMemberships: OrgMembership[];
  isProducer: boolean;
  isPerformer: boolean;
  isAdmin: boolean;
  isModerator: boolean;
}

// --- Organization types ---

export interface Organization {
  id: string;
  name: string;
  description?: string;
  is_archived: boolean;
  archived_at?: string;
  archived_by?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  org_id: string;
  user_id: string;
  role: OrgRole;
  is_active: boolean;
  joined_at: string;
  invited_by?: string;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    email: string;
  };
}

export interface OrgInvitation {
  id: string;
  org_id: string;
  invited_by: string;
  invited_email: string;
  role: OrgRole;
  token: string;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  accepted_at?: string;
  created_at: string;
}

export type CreateOrgData = {
  name: string;
  description?: string;
};

export type InviteMemberData = {
  org_id: string;
  email: string;
  role: OrgRole;
};

// --- Contact log types ---

export interface PerformerContactLog {
  id: string;
  show_instance_id: string;
  performer_id: string;
  contacted_by: string;
  contact_type: 'email' | 'sms' | 'phone';
  message_type: 'confirmation_request' | 'general' | 'reminder';
  notes?: string;
  created_at: string;
}

export type CreateContactLogData = {
  show_instance_id: string;
  performer_id: string;
  contact_type: 'email' | 'sms' | 'phone';
  message_type: 'confirmation_request' | 'general' | 'reminder';
  notes?: string;
};

export interface PerformerContactSummary {
  performer_id: string;
  show_instance_id: string;
  last_contacted_at: string | null;
  last_contact_type: 'email' | 'sms' | 'phone' | null;
  last_message_type: 'confirmation_request' | 'general' | 'reminder' | null;
  total_contacts: number;
}

// --- User preferences types ---

export interface UserPreference {
  id: string;
  user_id: string;
  active_org_id: string | null;
  created_at: string;
  updated_at: string;
}
