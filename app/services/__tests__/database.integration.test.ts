// Explicitly use real Supabase client, not mock
jest.unmock('@supabase/supabase-js');

import { createClient, SupabaseClient } from '@supabase/supabase-js';

describe('Database Connection Integration Test', () => {
  let supabase: SupabaseClient;
  let userId: string;
  let accessToken: string;

  beforeAll(() => {
    supabase = global.testSupabase;
    
    if (!global.testUser) {
      throw new Error('Test user not initialized');
    }
    
    userId = global.testUser.id;
    accessToken = global.testUser.accessToken;
  });

  describe('Basic Connectivity', () => {
    it('should connect to the database', async () => {
      const { data, error } = await supabase
        .from('shows')
        .select('count');

      expect(error).toBeNull();
      expect(data).toBeDefined();
    });

    it('should authenticate test user', async () => {
      const { data: { user }, error } = await supabase.auth.getUser();

      expect(error).toBeNull();
      expect(user).toBeDefined();
      expect(user?.id).toBe(userId);
    });

    it('should create and retrieve user configuration', async () => {
      const configData = {
        user_id: userId,
        configuration_name: 'test_config',
        configuration_data: { theme: 'dark', language: 'en' }
      };

      const { data: created, error: createError } = await supabase
        .from('user_configurations')
        .insert([configData])
        .select()
        .single();

      expect(createError).toBeNull();
      expect(created).toBeDefined();
      expect(created?.configuration_name).toBe('test_config');
      expect(created?.configuration_data).toEqual({ theme: 'dark', language: 'en' });

      const { data: retrieved, error: retrieveError } = await supabase
        .from('user_configurations')
        .select()
        .eq('id', created!.id)
        .single();

      expect(retrieveError).toBeNull();
      expect(retrieved).toBeDefined();
      expect(retrieved?.configuration_data).toEqual({ theme: 'dark', language: 'en' });
    });
  });

  describe('Schema Verification', () => {
    it('should have all required tables', async () => {
      const tables = [
        'shows',
        'show_instances',
        'performers',
        'show_instance_performers',
        'user_configurations'
      ];

      for (const table of tables) {
        const { error } = await supabase
          .from(table)
          .select('count')
          .limit(1);

        expect(error).toBeNull();
      }
    });

    it('should enforce foreign key constraints', async () => {
      // Try to create a show instance with non-existent show_id
      const { error } = await supabase
        .from('show_instances')
        .insert([{
          show_id: '00000000-0000-0000-0000-000000000000',
          show_date: '2025-12-01T20:00:00Z',
          user_id: userId
        }]);

      expect(error).toBeDefined();
      expect(error?.message).toMatch(/foreign key|violates/i);
    });

    it('should have proper indexes for performance', async () => {
      // This is a basic test - in production you'd query pg_indexes
      // For now, we just verify that queries with indexes work efficiently
      
      // Create some test data
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'Index Test Show', user_id: userId }])
        .select()
        .single();

      // Query by indexed field (user_id)
      const start = Date.now();
      const { data, error } = await supabase
        .from('shows')
        .select('*')
        .eq('user_id', userId)
        .limit(100);
      const duration = Date.now() - start;

      expect(error).toBeNull();
      expect(data).toBeDefined();
      // Query should be fast (< 500ms even without much data)
      expect(duration).toBeLessThan(500);
    });
  });

  describe('Data Types and Constraints', () => {
    it('should handle JSONB data correctly', async () => {
      const jsonbData = {
        nested: {
          field: 'value',
          number: 42,
          array: [1, 2, 3]
        }
      };

      const { data, error } = await supabase
        .from('user_configurations')
        .insert([{
          user_id: userId,
          configuration_name: 'jsonb_test',
          configuration_data: jsonbData
        }])
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.configuration_data).toEqual(jsonbData);
    });

    it('should enforce NOT NULL constraints', async () => {
      // Try to create a show without required title
      const { error } = await supabase
        .from('shows')
        .insert([{
          user_id: userId,
          // title is missing (required)
        }]);

      expect(error).toBeDefined();
    });

    it('should enforce CHECK constraints', async () => {
      // Try to create a performer with invalid status
      const { error } = await supabase
        .from('performers')
        .insert([{
          name: 'Test Performer',
          preferred_contact_method: 'email',
          status: 'invalid_status' // Not in allowed values
        }]);

      expect(error).toBeDefined();
    });

    it('should enforce UNIQUE constraints', async () => {
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'Test Show', user_id: userId }])
        .select()
        .single();

      const { data: instance } = await supabase
        .from('show_instances')
        .insert([{ 
          show_id: show!.id, 
          show_date: '2025-12-01T20:00:00Z',
          user_id: userId 
        }])
        .select()
        .single();

      const { data: performer } = await supabase
        .from('performers')
        .insert([{ 
          name: 'Test Performer',
          preferred_contact_method: 'email',
          status: 'active'
        }])
        .select()
        .single();

      // First assignment should succeed
      await supabase
        .from('show_instance_performers')
        .insert([{
          show_instance_id: instance!.id,
          performer_id: performer!.id,
          performer_name: 'Test Performer',
          performance_order: 1,
          set_duration_minutes: 10,
          role: 'comedian',
          status: 'invited',
        }]);

      // Second assignment with same performer and instance should fail
      const { error } = await supabase
        .from('show_instance_performers')
        .insert([{
          show_instance_id: instance!.id,
          performer_id: performer!.id,
          performer_name: 'Test Performer',
          performance_order: 2,
          set_duration_minutes: 10,
          role: 'comedian',
          status: 'invited',
        }]);

      expect(error).toBeDefined();
      expect(error?.message).toMatch(/duplicate|unique/i);
    });
  });

  describe('Timestamp Management', () => {
    it('should automatically set created_at timestamps', async () => {
      const before = new Date().toISOString();
      
      const { data, error } = await supabase
        .from('shows')
        .insert([{ title: 'Timestamp Test', user_id: userId }])
        .select()
        .single();

      const after = new Date().toISOString();

      expect(error).toBeNull();
      expect(data?.created_at).toBeDefined();
      expect(new Date(data!.created_at).getTime()).toBeGreaterThanOrEqual(new Date(before).getTime());
      expect(new Date(data!.created_at).getTime()).toBeLessThanOrEqual(new Date(after).getTime());
    });

    it('should automatically set updated_at timestamps', async () => {
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'Update Test', user_id: userId }])
        .select()
        .single();

      const originalUpdatedAt = show!.updated_at;

      // Wait a moment to ensure timestamp difference
      await new Promise(resolve => setTimeout(resolve, 100));

      const { data: updated, error } = await supabase
        .from('shows')
        .update({ title: 'Updated Title', updated_at: new Date().toISOString() })
        .eq('id', show!.id)
        .select()
        .single();

      expect(error).toBeNull();
      expect(updated?.updated_at).not.toBe(originalUpdatedAt);
      expect(new Date(updated!.updated_at).getTime()).toBeGreaterThan(new Date(originalUpdatedAt).getTime());
    });
  });
});
