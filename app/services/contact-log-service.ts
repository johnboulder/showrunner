import { supabase } from '../config/supabase';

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

export class ContactLogService {
  private supabaseClient: any;

  constructor(supabaseClient: any = supabase) {
    this.supabaseClient = supabaseClient;
  }

  private async getCurrentUserId(): Promise<string | null> {
    const { data: { user } } = await this.supabaseClient.auth.getUser();
    return user?.id ?? null;
  }

  async createContactLog(data: CreateContactLogData): Promise<{ data: PerformerContactLog | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data: log, error } = await this.supabaseClient
      .from('performer_contact_log')
      .insert({
        ...data,
        contacted_by: userId,
      })
      .select('*')
      .single();

    return { data: log, error };
  }

  async getContactLogs(showInstanceId: string, performerId: string): Promise<{ data: PerformerContactLog[] | null; error: any }> {
    const { data, error } = await this.supabaseClient
      .from('performer_contact_log')
      .select('*')
      .eq('show_instance_id', showInstanceId)
      .eq('performer_id', performerId)
      .order('created_at', { ascending: false });

    return { data, error };
  }

  async getContactSummaries(showInstanceId: string): Promise<{ data: PerformerContactSummary[] | null; error: any }> {
    const { data: logs, error } = await this.supabaseClient
      .from('performer_contact_log')
      .select('*')
      .eq('show_instance_id', showInstanceId)
      .order('created_at', { ascending: false });

    if (error) {
      return { data: null, error };
    }

    const summaryMap = new Map<string, PerformerContactSummary>();

    for (const log of logs) {
      const existing = summaryMap.get(log.performer_id);
      if (existing) {
        existing.total_contacts++;
      } else {
        summaryMap.set(log.performer_id, {
          performer_id: log.performer_id,
          show_instance_id: showInstanceId,
          last_contacted_at: log.created_at,
          last_contact_type: log.contact_type,
          last_message_type: log.message_type,
          total_contacts: 1,
        });
      }
    }

    return { data: Array.from(summaryMap.values()), error: null };
  }

  async sendConfirmationRequest(showInstanceId: string, performerId: string): Promise<{ data: PerformerContactLog | null; error: any }> {
    const userId = await this.getCurrentUserId();
    if (!userId) {
      return { data: null, error: { message: 'User not authenticated' } };
    }

    const { data: log, error } = await this.supabaseClient
      .from('performer_contact_log')
      .insert({
        show_instance_id: showInstanceId,
        performer_id: performerId,
        contacted_by: userId,
        contact_type: 'email',
        message_type: 'confirmation_request',
      })
      .select('*')
      .single();

    return { data: log, error };
  }
}

export const contactLogService = new ContactLogService();
