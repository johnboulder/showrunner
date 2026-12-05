// Supabase Configuration Tests
// Testing Supabase client setup and helper functions

import { jest } from '@jest/globals';

// Rely on global manual mock from jest.setup.ts
jest.mock('@supabase/supabase-js');

// Mock window.location
Object.defineProperty(window, 'location', {
  value: {
    origin: 'http://localhost:3000'
  },
  writable: true
});

// Mock import.meta.env
const mockEnv = {
  VITE_SUPABASE_URL: 'http://localhost:54321',
  VITE_SUPABASE_ANON_KEY: 'test-anon-key-with-32-characters-minimum'
};

describe('Supabase Configuration', () => {
  let supabaseConfig: any;
  let mockSupabaseClient: any;

  beforeEach(async () => {
    jest.resetModules();
    jest.clearAllMocks();

    // Re-import to get fresh instances
    supabaseConfig = await import('../supabase');
    mockSupabaseClient = supabaseConfig.supabase;
  });

  describe('Client Configuration', () => {
    it('should create Supabase client with correct configuration', () => {
      const { createClient } = require('@supabase/supabase-js');
      
      expect(createClient).toHaveBeenCalledWith(
        'http://localhost:54321', // Value from jest.setup.ts
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0', // Value from jest.setup.ts
        {
          auth: {
            autoRefreshToken: true,
            persistSession: true,
            detectSessionInUrl: true,
            flowType: 'pkce'
          }
        }
      );
    });

    it('should throw when env vars are not set', async () => {
      // Clear env provided via import.meta.env and stable fallback used by our Babel plugin
      const originalImport = (globalThis as any).import;
      const originalStable = (globalThis as any).__IMPORT_META_ENV__;
      Object.defineProperty(globalThis, 'import', {
        value: { meta: { env: {} } },
        configurable: true,
        writable: true
      });
      delete (globalThis as any).__IMPORT_META_ENV__;

      // Also clear process.env for these keys
      delete (process.env as any).VITE_SUPABASE_URL;
      delete (process.env as any).VITE_SUPABASE_ANON_KEY;

      // Reset modules so supabase.ts re-evaluates with empty env
      jest.resetModules();

      await expect(import('../supabase')).rejects.toThrow('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
      
      // Restore original import/meta and stable fallback
      Object.defineProperty(globalThis, 'import', {
        value: originalImport,
        configurable: true,
        writable: true
      });
      if (originalStable) {
        (globalThis as any).__IMPORT_META_ENV__ = originalStable;
      }
    });

    it('should export supabase client', () => {
      expect(supabaseConfig.supabase).toBeDefined();
      expect(supabaseConfig.supabase.auth).toBeDefined();
      expect(supabaseConfig.supabase.from).toBeDefined();
    });

    it('should build subpath-safe app URLs with buildAppUrl', () => {
      expect(
        supabaseConfig.buildAppUrl('/auth/verify', 'https://example.github.io', '/showrunner/')
      ).toBe('https://example.github.io/showrunner/auth/verify');
      expect(
        supabaseConfig.buildAppUrl('/', 'http://localhost:5173', '/')
      ).toBe('http://localhost:5173/');
      expect(
        supabaseConfig.buildAppUrl('/auth/verify', 'https://example.github.io', '/showrunner')
      ).toBe('https://example.github.io/showrunner/auth/verify');
    });
  });

  describe('Auth Helpers', () => {
    describe('signUp', () => {
      it('should call supabase auth signUp with correct parameters', async () => {
        const mockResponse = { data: { user: { id: '1' } }, error: null };
        mockSupabaseClient.auth.signUp.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.authHelpers.signUp('test@example.com', 'password123');

        expect(mockSupabaseClient.auth.signUp).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123',
          options: {
            emailRedirectTo: 'http://localhost:3000/'
          }
        });
        expect(result).toEqual(mockResponse);
      });

      it('should handle signup errors', async () => {
        const mockError = { message: 'Email already exists' };
        mockSupabaseClient.auth.signUp.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.authHelpers.signUp('test@example.com', 'password123');

        expect(result.error).toEqual(mockError);
        expect(result.data).toBeNull();
      });
    });

    describe('signIn', () => {
      it('should call supabase auth signInWithPassword with correct parameters', async () => {
        const mockResponse = { data: { user: { id: '1' }, session: { access_token: 'token' } }, error: null };
        mockSupabaseClient.auth.signInWithPassword.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.authHelpers.signIn('test@example.com', 'password123');

        expect(mockSupabaseClient.auth.signInWithPassword).toHaveBeenCalledWith({
          email: 'test@example.com',
          password: 'password123'
        });
        expect(result).toEqual(mockResponse);
      });

      it('should handle signin errors', async () => {
        const mockError = { message: 'Invalid credentials' };
        mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.authHelpers.signIn('test@example.com', 'wrongpassword');

        expect(result.error).toEqual(mockError);
        expect(result.data).toBeNull();
      });
    });

    describe('signOut', () => {
      it('should call supabase auth signOut', async () => {
        const mockResponse = { error: null };
        mockSupabaseClient.auth.signOut.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.authHelpers.signOut();

        expect(mockSupabaseClient.auth.signOut).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });

      it('should handle signout errors', async () => {
        const mockError = { message: 'Signout failed' };
        mockSupabaseClient.auth.signOut.mockResolvedValue({ error: mockError });

        const result = await supabaseConfig.authHelpers.signOut();

        expect(result.error).toEqual(mockError);
      });
    });

    describe('resetPassword', () => {
      it('should call supabase auth resetPasswordForEmail with correct parameters', async () => {
        const mockResponse = { data: {}, error: null };
        mockSupabaseClient.auth.resetPasswordForEmail.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.authHelpers.resetPassword('test@example.com');

        expect(mockSupabaseClient.auth.resetPasswordForEmail).toHaveBeenCalledWith(
          'test@example.com',
          { redirectTo: 'http://localhost:3000/auth/verify' }
        );
        expect(result).toEqual(mockResponse);
      });

      it('should handle reset password errors', async () => {
        const mockError = { message: 'Email not found' };
        mockSupabaseClient.auth.resetPasswordForEmail.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.authHelpers.resetPassword('nonexistent@example.com');

        expect(result.error).toEqual(mockError);
      });
    });

    describe('updatePassword', () => {
      it('should call supabase auth updateUser with new password', async () => {
        const mockResponse = { data: { user: { id: '1' } }, error: null };
        mockSupabaseClient.auth.updateUser.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.authHelpers.updatePassword('newpassword123');

        expect(mockSupabaseClient.auth.updateUser).toHaveBeenCalledWith({
          password: 'newpassword123'
        });
        expect(result).toEqual(mockResponse);
      });

      it('should handle update password errors', async () => {
        const mockError = { message: 'Password update failed' };
        mockSupabaseClient.auth.updateUser.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.authHelpers.updatePassword('newpassword123');

        expect(result.error).toEqual(mockError);
      });
    });

    describe('getCurrentUser', () => {
      it('should call supabase auth getUser', () => {
        const mockResponse = { data: { user: { id: '1' } }, error: null };
        mockSupabaseClient.auth.getUser.mockReturnValue(mockResponse);

        const result = supabaseConfig.authHelpers.getCurrentUser();

        expect(mockSupabaseClient.auth.getUser).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });

    describe('getSession', () => {
      it('should call supabase auth getSession', () => {
        const mockResponse = { data: { session: { access_token: 'token' } }, error: null };
        mockSupabaseClient.auth.getSession.mockReturnValue(mockResponse);

        const result = supabaseConfig.authHelpers.getSession();

        expect(mockSupabaseClient.auth.getSession).toHaveBeenCalled();
        expect(result).toEqual(mockResponse);
      });
    });
  });

  describe('Config Helpers', () => {
    let mockTable: any;

    beforeEach(() => {
      mockTable = {
        insert: jest.fn().mockReturnThis(),
        select: jest.fn().mockReturnThis(),
        update: jest.fn().mockReturnThis(),
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
      };
      mockSupabaseClient.from.mockReturnValue(mockTable);
    });

    describe('saveConfiguration', () => {
      it('should insert new configuration', async () => {
        const mockResponse = { data: [{ id: '1' }], error: null };
        mockTable.insert.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.configHelpers.saveConfiguration('test-config', { setting: 'value' });

        expect(mockSupabaseClient.from).toHaveBeenCalledWith('user_configurations');
        expect(mockTable.insert).toHaveBeenCalledWith([
          {
            configuration_name: 'test-config',
            configuration_data: { setting: 'value' }
          }
        ]);
        expect(result).toEqual(mockResponse);
      });

      it('should handle save configuration errors', async () => {
        const mockError = { message: 'Insert failed' };
        mockTable.insert.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.configHelpers.saveConfiguration('test-config', { setting: 'value' });

        expect(result.error).toEqual(mockError);
      });
    });

    describe('getConfigurations', () => {
      it('should fetch all configurations ordered by created_at', async () => {
        const mockResponse = { data: [{ id: '1', configuration_name: 'test' }], error: null };
        mockTable.order.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.configHelpers.getConfigurations();

        expect(mockSupabaseClient.from).toHaveBeenCalledWith('user_configurations');
        expect(mockTable.select).toHaveBeenCalledWith('*');
        expect(mockTable.order).toHaveBeenCalledWith('created_at', { ascending: false });
        expect(result).toEqual(mockResponse);
      });

      it('should handle get configurations errors', async () => {
        const mockError = { message: 'Select failed' };
        mockTable.order.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.configHelpers.getConfigurations();

        expect(result.error).toEqual(mockError);
      });
    });

    describe('updateConfiguration', () => {
      it('should update configuration by id', async () => {
        const mockResponse = { data: [{ id: '1' }], error: null };
        mockTable.eq.mockResolvedValue(mockResponse);
        
        // Mock current date
        const mockDate = '2024-01-01T00:00:00.000Z';
        jest.spyOn(Date.prototype, 'toISOString').mockReturnValue(mockDate);

        const result = await supabaseConfig.configHelpers.updateConfiguration(
          '1', 
          'updated-config', 
          { setting: 'new-value' }
        );

        expect(mockSupabaseClient.from).toHaveBeenCalledWith('user_configurations');
        expect(mockTable.update).toHaveBeenCalledWith({
          configuration_name: 'updated-config',
          configuration_data: { setting: 'new-value' },
          updated_at: mockDate
        });
        expect(mockTable.eq).toHaveBeenCalledWith('id', '1');
        expect(result).toEqual(mockResponse);
      });

      it('should handle update configuration errors', async () => {
        const mockError = { message: 'Update failed' };
        mockTable.eq.mockResolvedValue({ data: null, error: mockError });

        const result = await supabaseConfig.configHelpers.updateConfiguration(
          '1', 
          'updated-config', 
          { setting: 'new-value' }
        );

        expect(result.error).toEqual(mockError);
      });
    });

    describe('deleteConfiguration', () => {
      it('should delete configuration by id', async () => {
        const mockResponse = { error: null };
        mockTable.eq.mockResolvedValue(mockResponse);

        const result = await supabaseConfig.configHelpers.deleteConfiguration('1');

        expect(mockSupabaseClient.from).toHaveBeenCalledWith('user_configurations');
        expect(mockTable.delete).toHaveBeenCalled();
        expect(mockTable.eq).toHaveBeenCalledWith('id', '1');
        expect(result).toEqual(mockResponse);
      });

      it('should handle delete configuration errors', async () => {
        const mockError = { message: 'Delete failed' };
        mockTable.eq.mockResolvedValue({ error: mockError });

        const result = await supabaseConfig.configHelpers.deleteConfiguration('1');

        expect(result.error).toEqual(mockError);
      });
    });
  });

  describe('Integration Scenarios', () => {
    it('should support complete authentication flow', async () => {
      // Sign up
      mockSupabaseClient.auth.signUp.mockResolvedValue({ 
        data: { user: { id: '1', email: 'test@example.com' } }, 
        error: null 
      });

      // Sign in
      mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({ 
        data: { user: { id: '1' }, session: { access_token: 'token' } }, 
        error: null 
      });

      // Get current user
      mockSupabaseClient.auth.getUser.mockReturnValue({ 
        data: { user: { id: '1' } }, 
        error: null 
      });

      // Sign out
      mockSupabaseClient.auth.signOut.mockResolvedValue({ error: null });

      const signUpResult = await supabaseConfig.authHelpers.signUp('test@example.com', 'password123');
      const signInResult = await supabaseConfig.authHelpers.signIn('test@example.com', 'password123');
      const userResult = supabaseConfig.authHelpers.getCurrentUser();
      const signOutResult = await supabaseConfig.authHelpers.signOut();

      expect(signUpResult.error).toBeNull();
      expect(signInResult.error).toBeNull();
      expect(userResult.error).toBeNull();
      expect(signOutResult.error).toBeNull();
    });

    it('should support configuration management operations', async () => {
      // Test that all config helper methods are available and can be called
      expect(typeof supabaseConfig.configHelpers.saveConfiguration).toBe('function');
      expect(typeof supabaseConfig.configHelpers.getConfigurations).toBe('function');
      expect(typeof supabaseConfig.configHelpers.updateConfiguration).toBe('function');
      expect(typeof supabaseConfig.configHelpers.deleteConfiguration).toBe('function');
    });
  });
});