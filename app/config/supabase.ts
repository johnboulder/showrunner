import { createClient } from '@supabase/supabase-js'

// Resolve Vite-like environment in both app and Jest
function resolveEnv() {
  // Prefer a real import.meta.env provided on globalThis by test setup or Vite
  const viteEnv = (globalThis as any)?.import?.meta?.env as Record<string, any> | undefined;
  // If no env object is available, return empty to trigger defaults
  return viteEnv ?? {};
}

const env = resolveEnv();
const supabaseUrl = env.VITE_SUPABASE_URL || 'http://localhost:3001'
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || 'your-super-secret-jwt-token-with-at-least-32-characters-long'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce'
  }
})

// Auth helper functions
export const authHelpers = {
  signUp: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin
      }
    })
    return { data, error }
  },

  signIn: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    return { data, error }
  },

  signOut: async () => {
    const { error } = await supabase.auth.signOut()
    return { error }
  },

  resetPassword: async (email: string) => {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/verify`
    })
    return { data, error }
  },

  updatePassword: async (newPassword: string) => {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    })
    return { data, error }
  },

  getCurrentUser: () => {
    return supabase.auth.getUser()
  },

  getSession: () => {
    return supabase.auth.getSession()
  }
}

// Configuration data helpers
export const configHelpers = {
  saveConfiguration: async (name: string, data: any) => {
    const { data: result, error } = await supabase
      .from('user_configurations')
      .insert([
        {
          configuration_name: name,
          configuration_data: data
        }
      ])
    return { data: result, error }
  },

  getConfigurations: async () => {
    const { data, error } = await supabase
      .from('user_configurations')
      .select('*')
      .order('created_at', { ascending: false })
    return { data, error }
  },

  updateConfiguration: async (id: string, name: string, data: any) => {
    const { data: result, error } = await supabase
      .from('user_configurations')
      .update({
        configuration_name: name,
        configuration_data: data,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
    return { data: result, error }
  },

  deleteConfiguration: async (id: string) => {
    const { error } = await supabase
      .from('user_configurations')
      .delete()
      .eq('id', id)
    return { error }
  }
}
