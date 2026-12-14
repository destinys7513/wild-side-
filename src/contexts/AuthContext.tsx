import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getCurrentUser,
  getProfile,
  onAuthChange,
  requestPasswordReset,
  signIn as authSignIn,
  signOut as authSignOut,
  signUp as authSignUp,
  updatePassword as authUpdatePassword,
  type AuthResult,
  type Profile,
  type SessionUser,
} from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { loadEarnedFrames } from "@/lib/predictions";
import { setEarnedFrames } from "@/lib/profileStyle";

export interface SignUpInput {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface AppAuthState {
  user: SessionUser | null;
  profile: Profile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  signOut: (global?: boolean) => Promise<void>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updatePassword: (password: string) => Promise<AuthResult>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AppAuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    const current = await getCurrentUser();
    setUser(current);
    setProfile(current ? await getProfile(current.id) : null);
    // Los marcos exclusivos no se compran con puntos: se leen de la base.
    await loadEarnedFrames().catch(() => []);
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      const current = await getCurrentUser();
      if (!active) return;

      setUser(current);
      if (current) {
        const loaded = await getProfile(current.id);
        if (active) setProfile(loaded);
        await loadEarnedFrames().catch(() => []);
      }
      if (active) setIsLoading(false);
    })();

    const unsubscribe = onAuthChange((next) => {
      if (!active) return;
      setUser(next);
      if (!next) {
        setProfile(null);
        return;
      }
      void getProfile(next.id).then((loaded) => {
        if (active) setProfile(loaded);
      });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      const result = await authSignIn(email, password);
      if (result.ok) await refresh();
      return result;
    },
    [refresh]
  );

  const handleSignUp = useCallback(
    async (input: SignUpInput) => {
      const result = await authSignUp(input);
      if (result.ok && !result.needsConfirmation) await refresh();
      return result;
    },
    [refresh]
  );

  const handleSignOut = useCallback(async (global = false) => {
    await authSignOut(global);
    setUser(null);
    setProfile(null);
    setEarnedFrames([]);
  }, []);

  const handleUpdatePassword = useCallback(
    async (password: string) => {
      const result = await authUpdatePassword(password);
      if (result.ok) await refresh();
      return result;
    },
    [refresh]
  );

  const value = useMemo<AppAuthState>(
    () => ({
      user,
      profile,
      isLoading,
      isAuthenticated: !!user,
      isAdmin: !!user?.isAdmin,
      isConfigured: isSupabaseConfigured,
      signIn: handleSignIn,
      signUp: handleSignUp,
      signOut: handleSignOut,
      resetPassword: requestPasswordReset,
      updatePassword: handleUpdatePassword,
      refresh,
    }),
    [user, profile, isLoading, handleSignIn, handleSignUp, handleSignOut, handleUpdatePassword, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAppAuth(): AppAuthState {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAppAuth debe usarse dentro de <AuthProvider>");
  return context;
}
