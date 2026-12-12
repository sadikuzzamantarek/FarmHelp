import type { Session, User } from "@supabase/supabase-js";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  authErrorMessage,
  fetchProfile,
  getSession,
  isAuthConfigured,
  onAuthStateChange,
  signInWithEmail,
  signOut as signOutRequest,
  signUpWithEmail,
  type Profile,
  type SignupRole,
} from "@/services/auth";
import { fetchProviderByOwner } from "@/services/supabase";

/**
 * Prototype auth (decision 2026-12-07): email + password.
 * Phone OTP is deferred until an SMS provider is budgeted.
 */

type ProviderLink = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** False while the owner has not published yet (draft). */
  published: boolean;
  description: string | null;
  address: string | null;
  yearsExperience: number | null;
  serviceRadiusKm: number | null;
};

type AuthContextValue = {
  /** True once the stored session has been restored (or Supabase is absent). */
  ready: boolean;
  configured: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  /** Populated when the signed-in account owns a provider row (FR-14). */
  providerLink: ProviderLink | null;
  isSignedIn: boolean;
  isProvider: boolean;
  displayName: string;
  profileWarning: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    name: string;
    phone?: string;
    role?: SignupRole;
  }) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const CONFIGURED = isAuthConfigured();

function fallbackProfile(user: User): Profile {
  return {
    id: user.id,
    name:
      (user.user_metadata?.name as string | undefined) ??
      user.email?.split("@")[0] ??
      null,
    phone: (user.user_metadata?.phone as string | undefined) ?? null,
    language: "en",
    roles: ["farmer"],
  };
}

function toProviderLink(row: any): ProviderLink | null {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    lat: Number(row.lat),
    lng: Number(row.lng),
    // Older databases have no `published` column; treat those rows as public.
    published: row.published !== false,
    description: row.description ?? null,
    address: row.address ?? null,
    yearsExperience:
      row.years_experience == null ? null : Number(row.years_experience),
    serviceRadiusKm:
      row.service_radius_km == null ? null : Number(row.service_radius_km),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(!CONFIGURED);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [providerLink, setProviderLink] = useState<ProviderLink | null>(null);
  const [profileWarning, setProfileWarning] = useState<string | null>(null);

  const syncSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);

    if (!nextSession?.user) {
      setProfile(null);
      setProviderLink(null);
      setProfileWarning(null);
      return;
    }

    try {
      const nextProfile = await fetchProfile(nextSession.user.id);
      setProfile(nextProfile ?? fallbackProfile(nextSession.user));
      setProfileWarning(
        nextProfile
          ? null
          : "Profile row not found. Run the user_profiles migration and sign up again.",
      );
    } catch (error) {
      setProfile(fallbackProfile(nextSession.user));
      setProfileWarning(authErrorMessage(error));
    }

    try {
      const link = await fetchProviderByOwner(nextSession.user.id);
      setProviderLink(toProviderLink(link));
    } catch {
      setProviderLink(null);
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (!CONFIGURED) {
      setReady(true);
      return;
    }

    const guard = (nextSession: Session | null) => {
      if (!active) return;
      void syncSession(nextSession);
    };

    getSession()
      .then((stored) => {
        if (!active) return;
        return syncSession(stored);
      })
      .catch(() => {
        if (active) setReady(true);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    const unsubscribe = onAuthStateChange(guard);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [syncSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const data = await signInWithEmail(email, password);
      await syncSession(data.session ?? null);
    },
    [syncSession],
  );

  const signUp = useCallback(
    async (input: {
      email: string;
      password: string;
      name: string;
      phone?: string;
      role?: SignupRole;
    }) => {
      const result = await signUpWithEmail(input);
      if (result.session) await syncSession(result.session);
      return { needsConfirmation: result.needsConfirmation };
    },
    [syncSession],
  );

  const signOut = useCallback(async () => {
    await signOutRequest();
    setSession(null);
    setProfile(null);
    setProviderLink(null);
  }, []);

  const refresh = useCallback(async () => {
    const stored = await getSession();
    await syncSession(stored);
  }, [syncSession]);

  const roles = profile?.roles ?? [];
  const isProvider = roles.includes("provider_owner") || !!providerLink;

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      configured: CONFIGURED,
      session,
      user: session?.user ?? null,
      profile,
      providerLink,
      isSignedIn: !!session?.user,
      isProvider,
      displayName:
        profile?.name?.trim() ||
        session?.user?.email?.split("@")[0] ||
        "Farmer",
      profileWarning,
      signIn,
      signUp,
      signOut,
      refresh,
    }),
    [
      ready,
      session,
      profile,
      providerLink,
      isProvider,
      profileWarning,
      signIn,
      signUp,
      signOut,
      refresh,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return context;
}
