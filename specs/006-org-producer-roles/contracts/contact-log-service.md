# Service Contracts: Contact Log Service

**Feature**: 006-org-producer-roles
**Service**: `app/services/contact-log-service.ts`

## Types

```typescript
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

// Derived type for card display
export interface PerformerContactSummary {
  performer_id: string;
  show_instance_id: string;
  last_contacted_at: string | null;
  last_contact_type: 'email' | 'sms' | 'phone' | null;
  last_message_type: 'confirmation_request' | 'general' | 'reminder' | null;
  total_contacts: number;
}
```

## Methods

```typescript
// Record a new contact attempt (append-only).
createContactLog(data: CreateContactLogData): Promise<{ data: PerformerContactLog | null; error: any }>

// Get all contact logs for a specific performer on a specific show instance.
getContactLogs(showInstanceId: string, performerId: string): Promise<{ data: PerformerContactLog[] | null; error: any }>

// Get contact summaries for all performers on a show instance (for card display).
getContactSummaries(showInstanceId: string): Promise<{ data: PerformerContactSummary[] | null; error: any }>

// Record a confirmation request (convenience method wrapping createContactLog).
sendConfirmationRequest(showInstanceId: string, performerId: string): Promise<{ data: PerformerContactLog | null; error: any }>
```

## Return Convention

All methods return `{ data: T | null; error: any }` consistent with existing service patterns.
