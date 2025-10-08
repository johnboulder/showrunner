import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, authHelpers } from '../config/supabase';
import type { User, Session } from '@supabase/supabase-js';

interface AuthUser {
  id: string;
  email: string;
  user_metadata?: any;
}

interface AuthContextType {
  user: AuthUser | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isRecoverySession: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: any }>;
  signUp: (email: string, password: string) => Promise<{ error?: any }>;
  signOut: () => Promise<{ error?: any }>;
  resetPassword: (email: string) => Promise<{ error?: any }>;
  updatePassword: (newPassword: string) => Promise<{ error?: any }>;
  completePasswordRecovery: () => void;
  getToken: () => Promise<string | null>;
  getUserId: () => string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRecoverySession, setIsRecoverySession] = useState(false);

  // Note: Recovery token detection is now handled by the /verify route

  useEffect(() => {
    // Get initial session
    const getInitialSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setSession(session);
      
      // Check if this initial session is a recovery session
      const hasRecoveryFlag = localStorage.getItem('recovery_session') === 'true';
      const urlHasRecovery = window.location.pathname.includes('/auth/reset-password') ||
                             window.location.search.includes('recovery=true');
      
      if (session && (urlHasRecovery || hasRecoveryFlag)) {
        console.log('Initial recovery session detected');
        setIsRecoverySession(true);
        setUser(null);
        localStorage.setItem('recovery_session', 'true');
      } else {
        setUser(session?.user ? {
          id: session.user.id,
          email: session.user.email || '',
          user_metadata: session.user.user_metadata
        } : null);
        setIsRecoverySession(false);
      }
      
      setIsLoading(false);
    };

    getInitialSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event, session);
        
        setSession(session);
        
        // Check if this is a recovery session
        // Recovery sessions are primarily detected by the localStorage flag set by /verify route
        const hasRecoveryFlag = localStorage.getItem('recovery_session') === 'true';
        const isRecoveryEvent = event === 'PASSWORD_RECOVERY';
        
        const isRecoveryFlow = hasRecoveryFlag || isRecoveryEvent ||
                              (event === 'TOKEN_REFRESHED' && localStorage.getItem('recovery_session') === 'true');
        
        if (session && isRecoveryFlow && event !== 'SIGNED_OUT') {
          console.log('Recovery session detected via:', { hasRecoveryFlag, isRecoveryEvent, event });
          setIsRecoverySession(true);
          setUser(null); // Don't set user until password is reset
          localStorage.setItem('recovery_session', 'true');
        } else if (session && !isRecoveryFlow) {
          // Normal authenticated session
          setIsRecoverySession(false);
          setUser({
            id: session.user.id,
            email: session.user.email || '',
            user_metadata: session.user.user_metadata
          });
          localStorage.removeItem('recovery_session');
        } else {
          // No session
          setIsRecoverySession(false);
          setUser(null);
          localStorage.removeItem('recovery_session');
        }
        
        setIsLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await authHelpers.signIn(email, password);
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await authHelpers.signUp(email, password);
    return { error };
  };

  const signOutUser = async () => {
    await authHelpers.signOut();
  };

  const getToken = async (): Promise<string | null> => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  };

  const getUserId = (): string | null => {
    return user?.id || null;
  };

  const completePasswordRecovery = () => {
    console.log('Completing password recovery');
    setIsRecoverySession(false);
    localStorage.removeItem('recovery_session');
    
    // Set user as authenticated now that password reset is complete
    if (session?.user) {
      setUser({
        id: session.user.id,
        email: session.user.email || '',
        user_metadata: session.user.user_metadata
      });
    }
  };

  const value: AuthContextType = {
    user,
    session,
    isLoading,
    isAuthenticated: !!session && !isRecoverySession,
    isRecoverySession,
    signIn: authHelpers.signIn,
    signUp: authHelpers.signUp,
    signOut: authHelpers.signOut,
    resetPassword: authHelpers.resetPassword,
    updatePassword: authHelpers.updatePassword,
    completePasswordRecovery,
    getToken,
    getUserId,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
