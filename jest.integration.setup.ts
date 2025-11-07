import type { SupabaseClient } from '@supabase/supabase-js';

// Ensure we're using the real Supabase client, not the mock
jest.unmock('@supabase/supabase-js');
const { createClient } = jest.requireActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');

// Integration test environment variables
// PostgREST for data API
process.env.VITE_SUPABASE_URL = 'http://localhost:3003';
// JWT secret for authentication
process.env.VITE_SUPABASE_ANON_KEY = 'test-jwt-secret-with-at-least-32-characters-long';

// Global test utilities
declare global {
  var testSupabase: SupabaseClient;
  var testUser: { id: string; email: string; accessToken: string } | null;
}

// Create a real Supabase client for integration tests
const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY!;

global.testSupabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    // Use GoTrue for authentication
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
  global: {
    headers: {
      'apikey': supabaseKey,
    },
  },
});
global.testUser = null;

// Helper to wait for services to be ready
async function waitForServices(maxAttempts = 30) {
  console.log('Waiting for test services to be ready...');
  
  for (let i = 0; i < maxAttempts; i++) {
    try {
      // Try to connect to PostgREST
      const response = await fetch('http://localhost:3003/');
      if (response.status === 200 || response.status === 404) {
        console.log('✓ PostgREST is ready');
        
        // Try to connect to GoTrue
        const authResponse = await fetch('http://localhost:9998/health');
        if (authResponse.ok) {
          console.log('✓ GoTrue is ready');
          return true;
        }
      }
    } catch (error) {
      // Service not ready yet
    }
    
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  throw new Error('Services failed to start within timeout period');
}

// Setup before all tests
beforeAll(async () => {
  // Wait for Docker services to be ready
  await waitForServices();
  
  // Create a test user for authentication using GoTrue directly
  const email = `test-${Date.now()}@example.com`;
  const password = 'test-password-123';
  
  // Use GoTrue API directly to create user
  const signupResponse = await fetch('http://localhost:9998/signup', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
    }),
  });
  
  if (!signupResponse.ok) {
    const error = await signupResponse.text();
    console.error('Failed to create test user:', error);
    throw new Error(`Failed to create test user: ${error}`);
  }
  
  const authData = await signupResponse.json();
  
  if (!authData.user || !authData.user.id || !authData.access_token) {
    throw new Error('Failed to create test user session');
  }
  
  global.testUser = {
    id: authData.user.id,
    email: authData.user.email,
    accessToken: authData.access_token,
  };
  
  // Create Supabase client for tests
  // Note: We're using PostgREST directly (port 3003), not the full Supabase stack
  global.testSupabase = createClient(
    process.env.SUPABASE_URL || 'http://localhost:3003',
    process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.ZopqoUt20nEV9cklpv9W25nJjLNk7S4KhWjdeMQbfaU',
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${authData.access_token}`,
        },
      },
      db: {
        schema: 'public',
      },
    }
  );
  
  console.log('✓ Test user created:', email);
});

// Cleanup after each test
afterEach(async () => {
  if (!global.testUser || !global.testSupabase) return;
  
  try {
    const userId = global.testUser.id;
    
    // Clean up test data after each test
    // RLS policies will ensure we only delete our own data
    // Just need to delete in order respecting foreign keys
    
    // 1. Get all show instances for this user's shows
    const { data: shows } = await global.testSupabase
      .from('shows')
      .select('id');
    
    if (shows && shows.length > 0) {
      const showIds = shows.map((s: any) => s.id);
      
      // Get all show instances
      const { data: instances } = await global.testSupabase
        .from('show_instances')
        .select('id')
        .in('show_id', showIds);
      
      if (instances && instances.length > 0) {
        const instanceIds = instances.map((i: any) => i.id);
        
        // Delete performer assignments
        for (const instanceId of instanceIds) {
          await global.testSupabase
            .from('show_instance_performers')
            .delete()
            .eq('show_instance_id', instanceId);
        }
      }
      
      // Delete show instances
      for (const showId of showIds) {
        await global.testSupabase
          .from('show_instances')
          .delete()
          .eq('show_id', showId);
      }
      
      // Delete shows
      for (const showId of showIds) {
        await global.testSupabase
          .from('shows')
          .delete()
          .eq('id', showId);
      }
    }
    
    // Delete all performers (RLS will filter to user's performers)
    const { data: performers } = await global.testSupabase
      .from('performers')
      .select('id');
    
    if (performers && performers.length > 0) {
      for (const performer of performers) {
        await global.testSupabase
          .from('performers')
          .delete()
          .eq('id', performer.id);
      }
    }
    
    // Delete user configuration
    await global.testSupabase
      .from('user_configurations')
      .delete()
      .eq('user_id', userId);
      
  } catch (error) {
    // Silently ignore cleanup errors - tests should still pass
    // console.warn('Cleanup warning:', error);
  }
});

// Cleanup after all tests
afterAll(async () => {
  // Sign out
  if (global.testSupabase) {
    await global.testSupabase.auth.signOut();
  }
  
  console.log('✓ Integration tests completed');
});

// Export helper functions for tests
export async function authenticateTestUser() {
  if (!global.testUser) {
    throw new Error('Test user not initialized');
  }
  
  // Set the auth token for subsequent requests
  await global.testSupabase.auth.setSession({
    access_token: global.testUser.accessToken,
    refresh_token: 'mock-refresh-token',
  });
  
  return global.testUser;
}

export function getTestSupabase(): SupabaseClient {
  return global.testSupabase;
}

export function getTestUser() {
  return global.testUser;
}
