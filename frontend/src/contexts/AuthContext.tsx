import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { setUnauthorizedHandler } from "../services/api";

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  configured: boolean;
  sessionExpired: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  clearSessionExpired: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

function client() {
  if (!supabase) throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  return supabase;
}

export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Incorrect email or password.";
  if (m.includes("email not confirmed")) return "Confirm your email address first. Check your inbox for the link.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Try signing in.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a moment and try again.";
  if (m.includes("fetch") || m.includes("network")) return "Cannot reach the authentication service. Check your connection.";
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setLoading(false);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
    setSession(null);
  }, []);

  useEffect(() => {
    // The API rejected our token: the session is no longer valid.
    setUnauthorizedHandler(() => {
      setSessionExpired(true);
      void supabase?.auth.signOut();
      setSession(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const value = useMemo<AuthState>(() => ({
    user: session?.user ?? null,
    session,
    loading,
    configured: isSupabaseConfigured,
    sessionExpired,
    clearSessionExpired: () => setSessionExpired(false),
    signIn: async (email, password) => {
      const { error } = await client().auth.signInWithPassword({ email, password });
      if (error) throw new Error(friendlyAuthError(error.message));
      setSessionExpired(false);
    },
    signUp: async (fullName, email, password) => {
      const { data, error } = await client().auth.signUp({ email, password, options: { data: { full_name: fullName } } });
      if (error) throw new Error(friendlyAuthError(error.message));
      return { needsEmailConfirmation: !data.session };
    },
    signOut,
    resetPassword: async (email) => {
      const { error } = await client().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw new Error(friendlyAuthError(error.message));
    },
    updatePassword: async (password) => {
      const { error } = await client().auth.updateUser({ password });
      if (error) throw new Error(friendlyAuthError(error.message));
    },
  }), [session, loading, sessionExpired, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
