import { createClient } from '@supabase/supabase-js'

// Safely read Vite env vars without dynamically accessing import.meta.env
function readViteVarDirect(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY' | 'VITE_SUPABASE_AUTH_URL'): string | undefined {
  try {
    // Access properties directly so Vite can statically analyze
    if (key === 'VITE_SUPABASE_URL') return import.meta.env.VITE_SUPABASE_URL;
    if (key === 'VITE_SUPABASE_ANON_KEY') return import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (key === 'VITE_SUPABASE_AUTH_URL') return import.meta.env.VITE_SUPABASE_AUTH_URL;
  } catch {
    // Not in a context that supports import.meta
  }
  return undefined;
}

// Fallbacks: Jest provides globalThis.import.meta.env; Node SSR can use process.env
function readEnv(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY' | 'VITE_SUPABASE_AUTH_URL'): string | undefined {
  return (
    readViteVarDirect(key) ||
    (globalThis as any)?.import?.meta?.env?.[key] ||
    (typeof process !== 'undefined' ? (process.env as any)?.[key] : undefined)
  );
}

const supabaseUrl = readEnv('VITE_SUPABASE_URL');
const supabaseAnonKey = readEnv('VITE_SUPABASE_ANON_KEY');
const supabaseAuthUrl = readEnv('VITE_SUPABASE_AUTH_URL');

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Add them to .env.local (or your environment) and restart the dev server.');
}

// Create the Supabase client with custom auth URL if provided (for local dev)
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    // Use custom auth URL if provided (for local Docker setup where auth is on different port)
    ...(supabaseAuthUrl && {
      url: supabaseAuthUrl
    })
  }
})

function readBaseUrl(): string {
  try {
    if (import.meta.env.BASE_URL) return import.meta.env.BASE_URL;
  } catch {
    // Not in a context that supports import.meta
  }
  return (globalThis as any)?.import?.meta?.env?.BASE_URL || '/';
}

export function buildAppPath(path: string, baseUrl: string = readBaseUrl()): string {
  const cleanBase = baseUrl.replace(/^\/+|\/+$/g, '');
  const cleanPath = path.replace(/^\/+/, '');
  const prefix = cleanBase ? `/${cleanBase}` : '';
  return cleanPath ? `${prefix}/${cleanPath}` : `${prefix}/`;
}

export function buildAppUrl(
  path: string,
  origin: string = typeof window !== 'undefined' ? window.location.origin : '',
  baseUrl: string = readBaseUrl()
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}${buildAppPath(path, baseUrl)}`;
}

// Auth helper functions
export const authHelpers = {
  signUp: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: buildAppUrl('/')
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
      redirectTo: buildAppUrl('/auth/verify')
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
