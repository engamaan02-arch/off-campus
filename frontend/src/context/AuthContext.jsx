import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../api/client';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [latestVerification, setLatestVerification] = useState(null);
  const [cafeApplication, setCafeApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [backendMode, setBackendMode] = useState('local_demo');
  const [backendDemoMode, setBackendDemoMode] = useState(false);

  const demoEnabled = import.meta.env.VITE_DEMO_MODE === 'true' && backendDemoMode && backendMode !== 'supabase';

  const loadMe = useCallback(async (token) => {
    try {
      const data = await api.me(token);
      setUser(data.user);
      setLatestVerification(data.latest_verification || null);
      setCafeApplication(data.cafe_application || null);
      return data.user;
    } catch {
      setUser(null);
      setLatestVerification(null);
      setCafeApplication(null);
      setStoredToken('');
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    let authSubscription = null;

    async function init() {
      try {
        const health = await api.health();
        if (active) {
          setBackendMode(health.mode || 'local_demo');
          setBackendDemoMode(Boolean(health.demo_mode));
        }
      } catch {
        // Backend may still be booting
      }

      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        const sessionToken = data?.session?.access_token;
        if (sessionToken) {
          setStoredToken(sessionToken);
          await loadMe(sessionToken);
        }
        const { data: listener } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (event === 'INITIAL_SESSION') return;
          const t = session?.access_token || '';
          setStoredToken(t);
          if (t) await loadMe(t);
          else {
            setUser(null);
            setLatestVerification(null);
            setCafeApplication(null);
          }
        });
        authSubscription = listener?.subscription || null;
      } else {
        const token = getStoredToken();
        if (token) await loadMe(token);
      }
      if (active) setLoading(false);
    }
    init();
    return () => {
      active = false;
      authSubscription?.unsubscribe?.();
    };
  }, [loadMe]);

  const signIn = async (email, password) => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const token = data.session?.access_token || '';
      setStoredToken(token);
      return loadMe(token);
    }
    const data = await api.login({ email, password });
    setStoredToken(data.access_token);
    setUser(data.user);
    await loadMe(data.access_token);
    return data.user;
  };

  const signUp = async ({ email, password, full_name, display_name }) => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name, display_name } },
      });
      if (error) throw error;
      if (data.session?.access_token) {
        setStoredToken(data.session.access_token);
        return loadMe(data.session.access_token);
      }
      throw new Error('Check your email to confirm your account, then sign in.');
    }
    const data = await api.signup({ email, password, full_name, display_name });
    setStoredToken(data.access_token);
    setUser(data.user);
    setLatestVerification(null);
    return data.user;
  };

  const demoSignIn = async (role) => {
    const data = await api.demoLogin(role);
    setStoredToken(data.access_token);
    setUser(data.user);
    await loadMe(data.access_token);
    return data.user;
  };

  const requestPasswordReset = async (email) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth?mode=reset`,
      });
      if (error) throw error;
      return;
    }
    throw new Error('Password reset emails are enabled once Supabase Auth is connected.');
  };

  const updatePassword = async (newPassword) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      return;
    }
    throw new Error('Password updates require Supabase Auth.');
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setStoredToken('');
    setUser(null);
    setLatestVerification(null);
    setCafeApplication(null);
  };

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return null;
    return loadMe(token);
  }, [loadMe]);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        latestVerification,
        setLatestVerification,
        cafeApplication,
        setCafeApplication,
        loading,
        backendMode,
        demoEnabled,
        signIn,
        signUp,
        demoSignIn,
        requestPasswordReset,
        updatePassword,
        signOut,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
