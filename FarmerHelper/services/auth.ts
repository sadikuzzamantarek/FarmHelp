import AsyncStorage from "@react-native-async-storage/async-storage";

import { getSupabase } from "./supabase";

const NOT_CONFIGURED =
  "Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and " +
  "EXPO_PUBLIC_SUPABASE_ANON_KEY to .env, then restart the bundler.";

export type SignupRole = "farmer" | "provider";

/** Remembers "I signed up to be a provider" across the email-confirmation gap. */
const SIGNUP_INTENT_KEY = "farmhelper.signupRoleIntent";

export async function setSignupIntent(role: SignupRole): Promise<void> {
  try {
    await AsyncStorage.setItem(SIGNUP_INTENT_KEY, role);
  } catch {
    // Non-fatal: the user can still open "Become a provider" from Home.
  }
}

/** Reads and clears the stored intent. */
export async function takeSignupIntent(): Promise<SignupRole | null> {
  try {
    const value = await AsyncStorage.getItem(SIGNUP_INTENT_KEY);
    if (value) await AsyncStorage.removeItem(SIGNUP_INTENT_KEY);
    return value === "provider" || value === "farmer" ? value : null;
  } catch {
    return null;
  }
}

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
  role = "farmer",
}: {
  email: string;
  password: string;
  name: string;
  phone?: string;
  role?: SignupRole;
}) {
  const { data, error } = await client().auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { name: name.trim(), phone: phone?.trim() || null, role },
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

/** Re-send the sign-up confirmation email (GoTrue rate-limits this). */
export async function resendConfirmationEmail(email: string): Promise<void> {
  const { error } = await client().auth.resend({
    type: "signup",
    email: email.trim(),
  });
  if (error) throw error;
}

/** Send a password-reset link. Works only when email delivery is configured. */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await client().auth.resetPasswordForEmail(email.trim());
  if (error) throw error;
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
    return "This email is not confirmed yet. Open the confirmation link, or resend it below.";
  }
  if (/user already registered|already been registered|user_already_exists/i.test(message)) {
    return "That email already has an account. Sign in instead.";
  }
  if (
    /email_address_invalid|invalid email|is invalid/i.test(message) &&
    /email/i.test(message)
  ) {
    return "Use a working email address (for example Gmail or Outlook). Test domains such as .test are rejected by Supabase.";
  }
  if (/over_email_send_rate_limit|email rate limit|rate limit/i.test(message)) {
    return "Too many emails were sent just now. Wait a minute, then try again.";
  }
  if (/signups? (are )?disabled|signup_disabled/i.test(message)) {
    return "Sign-up is disabled for this project.";
  }
  if (/password/i.test(message) && /6 characters/i.test(message)) {
    return "Use a password with at least 6 characters.";
  }
  return message;
}
