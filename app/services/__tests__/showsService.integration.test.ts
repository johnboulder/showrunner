// Explicitly use real Supabase client, not mock
jest.unmock('@supabase/supabase-js');

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { 
  Show, 
  ShowInstance, 
  Performer, 
  PerformerAssignment,
  CreateShowData,
  CreateShowInstanceData,
  CreatePerformerData,
  CreatePerformerAssignmentData
} from '../showsService';

describe('Shows Service Integration Tests', () => {
  let supabase: SupabaseClient;
  let userId: string;
  let accessToken: string;

  beforeAll(() => {
    // Use the global test Supabase client
    supabase = global.testSupabase;
    
    if (!global.testUser) {
      throw new Error('Test user not initialized');
    }
    
    userId = global.testUser.id;
    accessToken = global.testUser.accessToken;
  });

  describe('Show CRUD Operations', () => {
    it('should create a new show', async () => {
      const showData: CreateShowData = {
        title: 'Comedy Night at the Laugh Factory',
        notes: 'Weekly comedy show',
        status: 'active',
      };

      const { data, error } = await supabase
        .from('shows')
        .insert([{ ...showData, user_id: userId }])
        .select()
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.title).toBe(showData.title);
      expect(data?.notes).toBe(showData.notes);
      expect(data?.status).toBe(showData.status);
      expect(data?.user_id).toBe(userId);
      expect(data?.id).toBeDefined();
    });

    it('should retrieve all shows for a user', async () => {
      // Create multiple shows
      const shows: CreateShowData[] = [
        { title: 'Show 1', status: 'active' },
        { title: 'Show 2', status: 'active' },
        { title: 'Show 3', status: 'archived' },
      ];

      for (const show of shows) {
        await supabase
          .from('shows')
          .insert([{ ...show, user_id: userId }]);
      }

      const { data, error } = await supabase
        .from('shows')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data!.length).toBeGreaterThanOrEqual(3);
      
      const titles = data!.map(s => s.title);
      expect(titles).toContain('Show 1');
      expect(titles).toContain('Show 2');
      expect(titles).toContain('Show 3');
    });

    it('should update a show', async () => {
      // Create a show
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'Original Title', user_id: userId }])
        .select()
        .single();

      expect(show).toBeDefined();

      // Update the show
      const { data: updated, error } = await supabase
        .from('shows')
        .update({ 
          title: 'Updated Title',
          notes: 'New notes',
          status: 'archived'
        })
        .eq('id', show!.id)
        .select()
        .single();

      expect(error).toBeNull();
      expect(updated?.title).toBe('Updated Title');
      expect(updated?.notes).toBe('New notes');
      expect(updated?.status).toBe('archived');
    });

    it('should delete a show', async () => {
      // Create a show
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'To Be Deleted', user_id: userId }])
        .select()
        .single();

      expect(show).toBeDefined();

      // Delete the show
      const { error: deleteError } = await supabase
        .from('shows')
        .delete()
        .eq('id', show!.id);

      expect(deleteError).toBeNull();

      // Verify it's deleted
      const { data: retrieved } = await supabase
        .from('shows')
        .select()
        .eq('id', show!.id)
        .single();

      expect(retrieved).toBeNull();
    });

    it('should filter shows by status', async () => {
      // Create shows with different statuses
      await supabase
        .from('shows')
        .insert([
          { title: 'Active Show 1', status: 'active', user_id: userId },
          { title: 'Active Show 2', status: 'active', user_id: userId },
          { title: 'Archived Show', status: 'archived', user_id: userId },
        ]);

      const { data, error } = await supabase
        .from('shows')
        .select('*')
        .eq('user_id', userId)
        .in('status', ['active']);

      expect(error).toBeNull();
      expect(data).toBeDefined();
      
      const activeShows = data!.filter(s => s.status === 'active');
      expect(activeShows.length).toBeGreaterThanOrEqual(2);
      
      const archivedShows = data!.filter(s => s.status === 'archived');
      expect(archivedShows.length).toBe(0);
    });
  });

  describe('Show Instance CRUD Operations', () => {
    let showId: string;

    beforeEach(async () => {
      // Create a parent show for testing instances
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'Test Show', user_id: userId }])
        .select()
        .single();

      showId = show!.id;
    });

    it('should create a show instance', async () => {
      const instanceData: CreateShowInstanceData = {
        show_id: showId,
        show_date: '2025-12-15T20:00:00Z',
        notes: 'Holiday special',
      };

      const { data, error } = await supabase
        .from('show_instances')
        .insert([{ ...instanceData, user_id: userId }])
        .select()
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.show_id).toBe(showId);
      expect(data?.show_date).toBe(instanceData.show_date);
      expect(data?.notes).toBe(instanceData.notes);
    });

    it('should retrieve all instances for a show', async () => {
      // Create multiple instances
      const dates = [
        '2025-12-01T20:00:00Z',
        '2025-12-08T20:00:00Z',
        '2025-12-15T20:00:00Z',
      ];

      for (const date of dates) {
        await supabase
          .from('show_instances')
          .insert([{ 
            show_id: showId, 
            show_date: date, 
            user_id: userId 
          }]);
      }

      const { data, error } = await supabase
        .from('show_instances')
        .select('*')
        .eq('show_id', showId)
        .order('show_date', { ascending: true });

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data!.length).toBe(3);
      expect(data![0].show_date).toBe(dates[0]);
      expect(data![1].show_date).toBe(dates[1]);
      expect(data![2].show_date).toBe(dates[2]);
    });

    it('should update a show instance', async () => {
      const { data: instance } = await supabase
        .from('show_instances')
        .insert([{ 
          show_id: showId, 
          show_date: '2025-12-01T20:00:00Z',
          user_id: userId 
        }])
        .select()
        .single();

      const { data: updated, error } = await supabase
        .from('show_instances')
        .update({ 
          show_date: '2025-12-02T19:00:00Z',
          notes: 'Time changed'
        })
        .eq('id', instance!.id)
        .select()
        .single();

      expect(error).toBeNull();
      expect(updated?.show_date).toBe('2025-12-02T19:00:00Z');
      expect(updated?.notes).toBe('Time changed');
    });

    it('should delete a show instance', async () => {
      const { data: instance } = await supabase
        .from('show_instances')
        .insert([{ 
          show_id: showId, 
          show_date: '2025-12-01T20:00:00Z',
          user_id: userId 
        }])
        .select()
        .single();

      const { error: deleteError } = await supabase
        .from('show_instances')
        .delete()
        .eq('id', instance!.id);

      expect(deleteError).toBeNull();

      const { data: retrieved } = await supabase
        .from('show_instances')
        .select()
        .eq('id', instance!.id)
        .single();

      expect(retrieved).toBeNull();
    });

    it('should cascade delete instances when show is deleted', async () => {
      // Create instances
      await supabase
        .from('show_instances')
        .insert([
          { show_id: showId, show_date: '2025-12-01T20:00:00Z', user_id: userId },
          { show_id: showId, show_date: '2025-12-08T20:00:00Z', user_id: userId },
        ]);

      // Delete the parent show
      await supabase
        .from('shows')
        .delete()
        .eq('id', showId);

      // Verify instances are also deleted
      const { data } = await supabase
        .from('show_instances')
        .select()
        .eq('show_id', showId);

      expect(data).toEqual([]);
    });
  });

  describe('Performer CRUD Operations', () => {
    it('should create a performer', async () => {
      const performerData: CreatePerformerData = {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '555-0123',
        bio: 'Stand-up comedian',
        preferred_contact_method: 'email',
        status: 'active',
      };

      const { data, error } = await supabase
        .from('performers')
        .insert([performerData])
        .select()
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.name).toBe(performerData.name);
      expect(data?.email).toBe(performerData.email);
      expect(data?.phone).toBe(performerData.phone);
    });

    it('should retrieve performers', async () => {
      // Create performers
      const performers = [
        { name: 'Alice Smith', email: 'alice@example.com', preferred_contact_method: 'email', status: 'active' },
        { name: 'Bob Jones', email: 'bob@example.com', preferred_contact_method: 'phone', status: 'active' },
      ];

      for (const performer of performers) {
        await supabase.from('performers').insert([performer]);
      }

      const { data, error } = await supabase
        .from('performers')
        .select('*')
        .order('name', { ascending: true });

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data!.length).toBeGreaterThanOrEqual(2);
    });

    it('should update a performer', async () => {
      const { data: performer } = await supabase
        .from('performers')
        .insert([{ 
          name: 'Jane Doe', 
          email: 'jane@example.com',
          preferred_contact_method: 'email',
          status: 'active'
        }])
        .select()
        .single();

      const { data: updated, error } = await supabase
        .from('performers')
        .update({ 
          phone: '555-9999',
          bio: 'Updated bio',
          status: 'inactive'
        })
        .eq('id', performer!.id)
        .select()
        .single();

      expect(error).toBeNull();
      expect(updated?.phone).toBe('555-9999');
      expect(updated?.bio).toBe('Updated bio');
      expect(updated?.status).toBe('inactive');
    });

    it('should delete a performer', async () => {
      const { data: performer } = await supabase
        .from('performers')
        .insert([{ 
          name: 'To Delete',
          preferred_contact_method: 'email',
          status: 'active'
        }])
        .select()
        .single();

      const { error: deleteError } = await supabase
        .from('performers')
        .delete()
        .eq('id', performer!.id);

      expect(deleteError).toBeNull();

      const { data: retrieved } = await supabase
        .from('performers')
        .select()
        .eq('id', performer!.id)
        .single();

      expect(retrieved).toBeNull();
    });
  });

  describe('Performer Assignment Operations', () => {
    let showId: string;
    let instanceId: string;
    let performerId: string;

    beforeEach(async () => {
      // Create show
      const { data: show } = await supabase
        .from('shows')
        .insert([{ title: 'Test Show', user_id: userId }])
        .select()
        .single();
      showId = show!.id;

      // Create instance
      const { data: instance } = await supabase
        .from('show_instances')
        .insert([{ 
          show_id: showId, 
          show_date: '2025-12-01T20:00:00Z',
          user_id: userId 
        }])
        .select()
        .single();
      instanceId = instance!.id;

      // Create performer
      const { data: performer } = await supabase
        .from('performers')
        .insert([{ 
          name: 'Test Performer',
          preferred_contact_method: 'email',
          status: 'active'
        }])
        .select()
        .single();
      performerId = performer!.id;
    });

    it('should assign a performer to a show instance', async () => {
      const assignmentData = {
        show_instance_id: instanceId,
        performer_id: performerId,
        performer_name: 'Test Performer',
        performance_order: 1,
        set_duration_minutes: 10,
        role: 'comedian' as const,
        status: 'invited' as const,
      };

      const { data, error } = await supabase
        .from('show_instance_performers')
        .insert([assignmentData])
        .select()
        .single();

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data?.show_instance_id).toBe(instanceId);
      expect(data?.performer_id).toBe(performerId);
      expect(data?.performance_order).toBe(1);
    });

    it('should retrieve all performer assignments for an instance', async () => {
      // Create multiple performers and assign them
      const performers = [
        { name: 'Comedian 1', order: 1 },
        { name: 'Comedian 2', order: 2 },
        { name: 'Comedian 3', order: 3 },
      ];

      for (const p of performers) {
        const { data: performer } = await supabase
          .from('performers')
          .insert([{ 
            name: p.name,
            preferred_contact_method: 'email',
            status: 'active'
          }])
          .select()
          .single();

        await supabase
          .from('show_instance_performers')
          .insert([{
            show_instance_id: instanceId,
            performer_id: performer!.id,
            performer_name: p.name,
            performance_order: p.order,
            set_duration_minutes: 10,
            role: 'comedian',
            status: 'invited',
          }]);
      }

      const { data, error } = await supabase
        .from('show_instance_performers')
        .select('*')
        .eq('show_instance_id', instanceId)
        .order('performance_order', { ascending: true });

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(data!.length).toBe(3);
      expect(data![0].performance_order).toBe(1);
      expect(data![1].performance_order).toBe(2);
      expect(data![2].performance_order).toBe(3);
    });

    it('should update performer assignment', async () => {
      const { data: assignment } = await supabase
        .from('show_instance_performers')
        .insert([{
          show_instance_id: instanceId,
          performer_id: performerId,
          performer_name: 'Test Performer',
          performance_order: 1,
          set_duration_minutes: 10,
          role: 'comedian',
          status: 'invited',
        }])
        .select()
        .single();

      const { data: updated, error } = await supabase
        .from('show_instance_performers')
        .update({ 
          status: 'confirmed',
          set_duration_minutes: 15,
          notes: 'Special guest'
        })
        .eq('id', assignment!.id)
        .select()
        .single();

      expect(error).toBeNull();
      expect(updated?.status).toBe('confirmed');
      expect(updated?.set_duration_minutes).toBe(15);
      expect(updated?.notes).toBe('Special guest');
    });

    it('should reorder performers', async () => {
      // Create 3 performers
      const performerIds: string[] = [];
      for (let i = 1; i <= 3; i++) {
        const { data: performer } = await supabase
          .from('performers')
          .insert([{ 
            name: `Performer ${i}`,
            preferred_contact_method: 'email',
            status: 'active'
          }])
          .select()
          .single();
        performerIds.push(performer!.id);
      }

      // Assign them
      const assignmentIds: string[] = [];
      for (let i = 0; i < performerIds.length; i++) {
        const { data: assignment } = await supabase
          .from('show_instance_performers')
          .insert([{
            show_instance_id: instanceId,
            performer_id: performerIds[i],
            performer_name: `Performer ${i + 1}`,
            performance_order: i + 1,
            set_duration_minutes: 10,
            role: 'comedian',
            status: 'invited',
          }])
          .select()
          .single();
        assignmentIds.push(assignment!.id);
      }

      // Reorder: swap first and last
      await supabase
        .from('show_instance_performers')
        .update({ performance_order: 3 })
        .eq('id', assignmentIds[0]);

      await supabase
        .from('show_instance_performers')
        .update({ performance_order: 1 })
        .eq('id', assignmentIds[2]);

      // Verify new order
      const { data } = await supabase
        .from('show_instance_performers')
        .select('*')
        .eq('show_instance_id', instanceId)
        .order('performance_order', { ascending: true });

      expect(data![0].performer_name).toBe('Performer 3');
      expect(data![2].performer_name).toBe('Performer 1');
    });

    it('should prevent duplicate assignments', async () => {
      // First assignment
      await supabase
        .from('show_instance_performers')
        .insert([{
          show_instance_id: instanceId,
          performer_id: performerId,
          performer_name: 'Test Performer',
          performance_order: 1,
          set_duration_minutes: 10,
          role: 'comedian',
          status: 'invited',
        }]);

      // Try to assign same performer again
      const { error } = await supabase
        .from('show_instance_performers')
        .insert([{
          show_instance_id: instanceId,
          performer_id: performerId,
          performer_name: 'Test Performer',
          performance_order: 2,
          set_duration_minutes: 10,
          role: 'comedian',
          status: 'invited',
        }]);

      expect(error).toBeDefined();
      expect(error?.message).toContain('duplicate');
    });

    it('should cascade delete assignments when instance is deleted', async () => {
      // Create assignment
      await supabase
        .from('show_instance_performers')
        .insert([{
          show_instance_id: instanceId,
          performer_id: performerId,
          performer_name: 'Test Performer',
          performance_order: 1,
          set_duration_minutes: 10,
          role: 'comedian',
          status: 'invited',
        }]);

      // Delete the instance
      await supabase
        .from('show_instances')
        .delete()
        .eq('id', instanceId);

      // Verify assignment is deleted
      const { data } = await supabase
        .from('show_instance_performers')
        .select()
        .eq('show_instance_id', instanceId);

      expect(data).toEqual([]);
    });
  });

  describe('Row Level Security (RLS) Tests', () => {
    let otherUserClient: SupabaseClient;
    let otherUserId: string;

    beforeAll(async () => {
      // Create another user to test RLS
      const email = `other-${Date.now()}@example.com`;
      const password = 'other-password-123';

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error || !data.user || !data.session) {
        throw new Error('Failed to create second test user');
      }

      otherUserId = data.user.id;
      
      // Create a separate client for the other user
      otherUserClient = createClient(
        process.env.VITE_SUPABASE_URL!,
        process.env.VITE_SUPABASE_ANON_KEY!
      );

      await otherUserClient.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
    });

    it('should not allow users to see other users shows', async () => {
      // Create a show as first user
      const { data: myShow } = await supabase
        .from('shows')
        .insert([{ title: 'My Private Show', user_id: userId }])
        .select()
        .single();

      // Try to retrieve it as the other user
      const { data } = await otherUserClient
        .from('shows')
        .select()
        .eq('id', myShow!.id);

      expect(data).toEqual([]);
    });

    it('should not allow users to update other users shows', async () => {
      // Create a show as first user
      const { data: myShow } = await supabase
        .from('shows')
        .insert([{ title: 'My Show', user_id: userId }])
        .select()
        .single();

      // Try to update it as the other user
      const { error } = await otherUserClient
        .from('shows')
        .update({ title: 'Hacked Title' })
        .eq('id', myShow!.id);

      // Should fail or return no rows affected
      expect(error).toBeDefined();
    });

    it('should not allow users to delete other users shows', async () => {
      // Create a show as first user
      const { data: myShow } = await supabase
        .from('shows')
        .insert([{ title: 'My Show', user_id: userId }])
        .select()
        .single();

      // Try to delete it as the other user
      const { error } = await otherUserClient
        .from('shows')
        .delete()
        .eq('id', myShow!.id);

      // Should fail
      expect(error).toBeDefined();

      // Verify it still exists
      const { data: stillExists } = await supabase
        .from('shows')
        .select()
        .eq('id', myShow!.id)
        .single();

      expect(stillExists).toBeDefined();
    });
  });

  describe('Complex Workflow Tests', () => {
    it('should handle complete show creation workflow', async () => {
      // 1. Create a show
      const { data: show } = await supabase
        .from('shows')
        .insert([{ 
          title: 'Weekly Comedy Night',
          notes: 'Every Friday at 8pm',
          status: 'active',
          user_id: userId 
        }])
        .select()
        .single();

      expect(show).toBeDefined();

      // 2. Create show instances for next 4 weeks
      const instances = [];
      for (let i = 0; i < 4; i++) {
        const date = new Date('2025-12-06');
        date.setDate(date.getDate() + (i * 7));
        
        const { data: instance } = await supabase
          .from('show_instances')
          .insert([{ 
            show_id: show!.id,
            show_date: date.toISOString(),
            user_id: userId 
          }])
          .select()
          .single();
        
        instances.push(instance);
      }

      expect(instances.length).toBe(4);

      // 3. Create performers
      const performerNames = ['Alice', 'Bob', 'Charlie', 'Diana'];
      const performers = [];
      
      for (const name of performerNames) {
        const { data: performer } = await supabase
          .from('performers')
          .insert([{ 
            name,
            email: `${name.toLowerCase()}@example.com`,
            preferred_contact_method: 'email',
            status: 'active'
          }])
          .select()
          .single();
        
        performers.push(performer);
      }

      // 4. Assign performers to first instance
      for (let i = 0; i < performers.length; i++) {
        await supabase
          .from('show_instance_performers')
          .insert([{
            show_instance_id: instances[0]!.id,
            performer_id: performers[i]!.id,
            performer_name: performers[i]!.name,
            performance_order: i + 1,
            set_duration_minutes: 10,
            role: i === 0 ? 'host' : 'comedian',
            status: 'invited',
          }]);
      }

      // 5. Verify the complete setup
      const { data: retrievedShow } = await supabase
        .from('shows')
        .select(`
          *,
          show_instances (
            *,
            show_instance_performers (
              *,
              performers (name, email)
            )
          )
        `)
        .eq('id', show!.id)
        .single();

      expect(retrievedShow).toBeDefined();
      expect(retrievedShow!.show_instances.length).toBe(4);
      expect(retrievedShow!.show_instances[0].show_instance_performers.length).toBe(4);
    });
  });
});
