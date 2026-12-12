import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/contexts/toast";
import {
  authErrorMessage,
  requestPasswordReset,
  resendConfirmationEmail,
  setSignupIntent,
  takeSignupIntent,
  type SignupRole,
} from "@/services/auth";

type Mode = "signin" | "signup";

const ROLES: {
  id: SignupRole;
  label: string;
  icon: "account-outline" | "storefront-outline";
  hint: string;
}[] = [
  {
    id: "farmer",
    label: "Farmer",
    icon: "account-outline",
    hint: "Find tractors, sprayers and seed near your land.",
  },
  {
    id: "provider",
    label: "Provider",
    icon: "storefront-outline",
    hint: "You will set up your business and first offer right after sign-up.",
  },
];

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { configured, signIn, signUp, refresh } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<Mode>("signin");
  const [role, setRole] = useState<SignupRole>("farmer");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Set when Supabase asked for email confirmation (no session yet). */
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<SignupRole>("farmer");
  const [resending, setResending] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const goAfterAuth = (nextRole: SignupRole) => {
    if (nextRole === "provider") {
      router.replace("/provider/become");
      return;
    }
    done();
  };

  const submit = async () => {
    setError(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Use a password with at least 6 characters.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      setError("Enter your name so providers know who is asking.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        await signIn(email.trim(), password);
        await refresh();
        // A provider sign-up that needed confirmation resumes here.
        const intent = await takeSignupIntent();
        showToast("Signed in", "success");
        goAfterAuth(intent === "provider" ? "provider" : "farmer");
      } else {
        const result = await signUp({
          email: email.trim(),
          password,
          name: name.trim(),
          phone: phone.trim() || undefined,
          role,
        });

        if (result.needsConfirmation) {
          await setSignupIntent(role);
          setPendingEmail(email.trim());
          setPendingRole(role);
          return;
        }

        showToast(
          role === "provider"
            ? "Account created — set up your provider"
            : "Account created",
          "success",
        );
        goAfterAuth(role);
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!pendingEmail) return;
    setResending(true);
    setError(null);
    try {
      await resendConfirmationEmail(pendingEmail);
      showToast("Confirmation email sent again", "success");
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const forgotPassword = async () => {
    if (!email.trim() || !email.includes("@")) {
      setError("Enter your email above first, then tap Forgot password.");
      return;
    }
    setResetBusy(true);
    setError(null);
    try {
      await requestPasswordReset(email.trim());
      showToast("If that email exists, a reset link is on its way.", "info");
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setResetBusy(false);
    }
  };

  const backToSignIn = () => {
    setPendingEmail(null);
    setMode("signin");
    setError(null);
  };

  const activeRole = ROLES.find((entry) => entry.id === role) ?? ROLES[0];

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: insets.top + 12,
          paddingBottom: 36,
        }}
      >
        <View style={styles.topRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() =>
              pendingEmail ? backToSignIn() : router.canGoBack() ? router.back() : router.replace("/")
            }
            style={[
              styles.backButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={20}
              color={colors.text}
            />
          </Pressable>
          <View
            style={[styles.brandMark, { backgroundColor: colors.primarySoft }]}
          >
            <MaterialCommunityIcons
              name="sprout"
              size={18}
              color={colors.primary}
            />
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>
          {pendingEmail
            ? "Check your email"
            : mode === "signin"
              ? "Sign in"
              : "Create your account"}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {pendingEmail
            ? "One step left before you can use FarmHelper."
            : "Save your land, send booking requests and see providers' contact details after they accept."}
        </Text>

        {!configured ? (
          <View
            style={[
              styles.warnCard,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent },
            ]}
          >
            <MaterialCommunityIcons
              name="cloud-off-outline"
              size={20}
              color={colors.accent}
            />
            <View style={styles.warnTextWrap}>
              <Text style={[styles.warnTitle, { color: colors.text }]}>
                Supabase is not configured
              </Text>
              <Text style={[styles.warnBody, { color: colors.textMuted }]}>
                Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to
                .env, then restart the bundler.
              </Text>
            </View>
          </View>
        ) : null}

        {pendingEmail ? (
          <View
            style={[
              styles.pendingCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.pendingIcon,
                { backgroundColor: withAlpha(colors.primary, isDark ? 0.24 : 0.14) },
              ]}
            >
              <MaterialCommunityIcons
                name="email-check-outline"
                size={26}
                color={colors.primary}
              />
            </View>

            <Text style={[styles.pendingTitle, { color: colors.text }]}>
              Confirm {pendingEmail}
            </Text>
            <Text style={[styles.pendingBody, { color: colors.textMuted }]}>
              We sent a confirmation link to that address. Open it, then come
              back and sign in.
              {pendingRole === "provider"
                ? " You chose Provider — after signing in you will go straight to provider setup."
                : ""}
            </Text>

            {error ? (
              <View
                style={[
                  styles.errorCard,
                  {
                    backgroundColor: withAlpha(colors.danger, isDark ? 0.18 : 0.1),
                    borderColor: colors.danger,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.danger}
                />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {error}
                </Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={resending}
              onPress={() => void resend()}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: resending ? 0.6 : pressed ? 0.86 : 1,
                },
              ]}
            >
              {resending ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <MaterialCommunityIcons
                  name="email-sync-outline"
                  size={18}
                  color={colors.onPrimary}
                />
              )}
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                {resending ? "Sending…" : "Resend email"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={backToSignIn}
              style={styles.linkButton}
            >
              <Text style={[styles.linkText, { color: colors.primary }]}>
                I confirmed — go to sign in
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.modeRow}>
              {(["signin", "signup"] as Mode[]).map((entry) => {
                const active = entry === mode;
                return (
                  <Pressable
                    key={entry}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setMode(entry);
                      setError(null);
                    }}
                    style={[
                      styles.modeChip,
                      {
                        backgroundColor: active ? colors.primary : colors.chip,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        { color: active ? colors.onPrimary : colors.text },
                      ]}
                    >
                      {entry === "signin" ? "Sign in" : "Sign up"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {mode === "signup" ? (
              <>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  I am a
                </Text>
                <View style={styles.roleRow}>
                  {ROLES.map((entry) => {
                    const active = entry.id === role;
                    return (
                      <Pressable
                        key={entry.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => setRole(entry.id)}
                        style={[
                          styles.roleChip,
                          {
                            backgroundColor: active ? colors.primary : colors.chip,
                            borderColor: active
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={entry.icon}
                          size={16}
                          color={active ? colors.onPrimary : colors.textMuted}
                        />
                        <Text
                          style={[
                            styles.roleText,
                            { color: active ? colors.onPrimary : colors.text },
                          ]}
                        >
                          {entry.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.roleHint, { color: colors.textMuted }]}>
                  {activeRole.hint}
                </Text>

                <Text style={[styles.label, { color: colors.textMuted }]}>
                  Your name
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.chip,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  placeholder="Rahim Uddin"
                  placeholderTextColor={colors.textMuted}
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    setError(null);
                  }}
                  autoCapitalize="words"
                />

                <Text style={[styles.label, { color: colors.textMuted }]}>
                  Phone (optional)
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.chip,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                  placeholder="01XXXXXXXXX"
                  placeholderTextColor={colors.textMuted}
                  value={phone}
                  onChangeText={(text) => {
                    setPhone(text);
                    setError(null);
                  }}
                  keyboardType="phone-pad"
                />
              </>
            ) : null}

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Email
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.chip,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError(null);
              }}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
            />

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Password
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.chip,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="At least 6 characters"
              placeholderTextColor={colors.textMuted}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError(null);
              }}
              secureTextEntry
              autoCapitalize="none"
            />

            {error ? (
              <View
                style={[
                  styles.errorCard,
                  {
                    backgroundColor: withAlpha(colors.danger, isDark ? 0.18 : 0.1),
                    borderColor: colors.danger,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={16}
                  color={colors.danger}
                />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {error}
                </Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              disabled={busy || !configured}
              onPress={submit}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: busy || !configured ? 0.55 : pressed ? 0.86 : 1,
                },
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <MaterialCommunityIcons
                  name={
                    mode === "signin"
                      ? "login"
                      : role === "provider"
                        ? "storefront-plus-outline"
                        : "account-plus-outline"
                  }
                  size={19}
                  color={colors.onPrimary}
                />
              )}
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                {busy
                  ? "Please wait…"
                  : mode === "signin"
                    ? "Sign in"
                    : role === "provider"
                      ? "Create provider account"
                      : "Create account"}
              </Text>
            </Pressable>

            {mode === "signin" ? (
              <Pressable
                accessibilityRole="button"
                disabled={resetBusy}
                onPress={() => void forgotPassword()}
                style={styles.linkButton}
              >
                <Text style={[styles.linkText, { color: colors.primary }]}>
                  {resetBusy ? "Sending reset link…" : "Forgot password?"}
                </Text>
              </Pressable>
            ) : null}

            <Text style={[styles.footnote, { color: colors.textMuted }]}>
              Prototype auth: email + password. Phone OTP is planned for the
              pilot once an SMS provider is budgeted. Demo provider records are
              synthetic.
            </Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.3 },
  subtitle: { fontSize: 13.5, lineHeight: 20, marginTop: 6 },
  warnCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginTop: 16,
  },
  warnTextWrap: { flex: 1 },
  warnTitle: { fontSize: 13, fontWeight: "800" },
  warnBody: { fontSize: 12, lineHeight: 17, marginTop: 2 },
  modeRow: { flexDirection: "row", gap: 8, marginTop: 20 },
  modeChip: {
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 9,
  },
  modeText: { fontSize: 13, fontWeight: "800" },
  roleRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  roleChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
  },
  roleText: { fontSize: 13, fontWeight: "800" },
  roleHint: { fontSize: 11.5, lineHeight: 16, marginTop: 7 },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: "600",
  },
  errorCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginTop: 14,
  },
  errorText: { fontSize: 12.5, lineHeight: 17, flex: 1, fontWeight: "600" },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 18,
  },
  primaryButtonText: { fontSize: 15, fontWeight: "800" },
  linkButton: { alignItems: "center", paddingVertical: 10, marginTop: 2 },
  linkText: { fontSize: 12.5, fontWeight: "800" },
  footnote: { fontSize: 11.5, lineHeight: 16, marginTop: 18 },
  pendingCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    marginTop: 18,
  },
  pendingIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  pendingTitle: { fontSize: 17, fontWeight: "800" },
  pendingBody: { fontSize: 12.5, lineHeight: 18, marginTop: 6 },
});
