import { getSupabase } from "./supabase";

const NOT_CONFIGURED =
  "Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and " +
  "EXPO_PUBLIC_SUPABASE_ANON_KEY to .env, then restart the bundler.";

export type Profile = {
  id: string;
  name: string | null;
  phone: string | null;
  language: "en" | "bn";
  roles: string[];
};

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

export const isAuthConfigured = () => getSupabase() !== null;

export async function getSession() {
  const { data, error } = await client().auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAuthStateChange(callback: (session: any) => void) {
  const supabase = getSupabase();
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange(
    (_event: string, session: any) => {
      callback(session);
    },
  );
  return () => data.subscription.unsubscribe();
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await client().auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail({
  email,
  password,
  name,
  phone,
}: {
  email: string;
  password: string;
  name: string;
  phone?: string;
}) {
  const { data, error } = await client().auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { name: name.trim(), phone: phone?.trim() || null },
    },
  });
  if (error) throw error;
  return {
    user: data.user,
    session: data.session,
    // When "Confirm email" is enabled in Supabase, sign-up returns no session.
    needsConfirmation: !data.session,
  };
}

export async function signOut() {
  const { error } = await client().auth.signOut();
  if (error) throw error;
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await client()
    .from("user_profiles")
    .select("id, name, phone, language, roles")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data as Profile | null) ?? null;
}

export async function updateProfile(
  userId: string,
  patch: { name?: string; phone?: string | null; language?: "en" | "bn" },
) {
  const { error } = await client()
    .from("user_profiles")
    .update(patch)
    .eq("id", userId);
  if (error) throw error;
}

/** Human-readable message for the common Supabase auth failures. */
export function authErrorMessage(error: unknown): string {
  const message = (error as any)?.message ?? "Something went wrong";
  if (/invalid login credentials/i.test(message)) {
    return "Email or password is incorrect.";
  }
  if (/email not confirmed/i.test(message)) {
    return "Confirm your email first, or disable email confirmation in the demo project.";
  }
  if (/user already registered/i.test(message)) {
    return "That email already has an account. Sign in instead.";
  }
  if (/password/i.test(message) && /6 characters/i.test(message)) {
    return "Use a password with at least 6 characters.";
  }
  return message;
}
