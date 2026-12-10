import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormField } from "@/components/form-field";
import { LocationCard } from "@/components/location-card";
import { LocationPicker, sourceLabel } from "@/components/location-picker";
import { Skeleton } from "@/components/skeleton";
import { withAlpha } from "@/constants/app-theme";
import {
  SERVICES,
  getServiceAccent,
  isServiceId,
  type ServiceId,
} from "@/constants/services";
import { useAppTheme } from "@/contexts/app-theme";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/contexts/toast";
import {
  createProviderDraft,
  providerErrorMessage,
  publishProvider,
  updateProviderProfile,
  upsertOffer,
} from "@/services/provider";
import { fetchProviderByOwner } from "@/services/supabase";
import {
  parseOptionalNumber,
  validateProviderForm,
} from "@/utils/providerValidation";
import type { LatLng } from "@/utils/geoBounds";

/** Matches services/geoClient.DEFAULT_CENTER (Rangpur). */
const DEFAULT_HUB = { lat: 25.7439, lng: 89.2752 };

const LANGUAGES = [
  { id: "bn", label: "বাংলা" },
  { id: "en", label: "English" },
];

export default function BecomeProviderScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const { colors, mode, isDark } = useAppTheme();
  const { ready, configured, isSignedIn, providerLink, user, refresh } =
    useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [yearsText, setYearsText] = useState("");
  const [radiusText, setRadiusText] = useState("15");
  const [languages, setLanguages] = useState<string[]>(["bn", "en"]);
  const [service, setService] = useState<ServiceId>("tractor");
  const [priceText, setPriceText] = useState("");
  const [minChargeText, setMinChargeText] = useState("");
  const [notes, setNotes] = useState("");
  const [hub, setHub] = useState<LatLng>(DEFAULT_HUB);
  const [hubSource, setHubSource] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Prefill from the existing draft/profile or from a map handoff.
  useEffect(() => {
    if (params.lat && params.lng) {
      const lat = Number(params.lat);
      const lng = Number(params.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        setHub({ lat, lng });
        setHubSource("From the map");
      }
    }
    if (!providerLink) return;
    setName(providerLink.name ?? "");
    setDescription(providerLink.description ?? "");
    setAddress(providerLink.address ?? "");
    setYearsText(
      providerLink.yearsExperience == null
        ? ""
        : String(providerLink.yearsExperience),
    );
    setRadiusText(String(providerLink.serviceRadiusKm ?? 15));
    setHub({ lat: providerLink.lat, lng: providerLink.lng });
    setHubSource("Saved hub");
  }, [providerLink, params.lat, params.lng]);

  const toggleLanguage = (id: string) => {
    setLanguages((current) => {
      if (current.includes(id)) {
        const next = current.filter((entry) => entry !== id);
        return next.length ? next : current;
      }
      return [...current, id];
    });
  };

  const selectedService = useMemo(
    () => SERVICES.find((entry) => entry.id === service) ?? SERVICES[0],
    [service],
  );

  const alreadyPublished = providerLink?.published === true;
  const isDraft = providerLink != null && providerLink.published === false;

  const submit = async () => {
    const lat = hub.lat;
    const lng = hub.lng;
    const yearsExperience = parseOptionalNumber(yearsText);
    const serviceRadiusKm = Number(radiusText.replace(",", "."));
    const price = Number(priceText.replace(",", "."));
    const minCharge = parseOptionalNumber(minChargeText);

    const errors = validateProviderForm({
      name,
      lat,
      lng,
      yearsExperience,
      serviceRadiusKm,
      price,
      minCharge,
    });
    if (!isServiceId(service)) errors.push("Choose a service.");
    if (errors.length) {
      showToast(errors[0], "error");
      return;
    }

    setSaving(true);
    try {
      const profile = {
        name,
        lat,
        lng,
        description,
        address,
        languages,
        yearsExperience,
        serviceRadiusKm,
      };

      let providerId = providerLink?.id ?? null;
      if (!providerId && user) {
        // Re-check: the context may be stale (or older rows may exist), and a
        // second provider row must never be created for the same account.
        const existing = await fetchProviderByOwner(user.id);
        providerId = existing?.id ?? null;
      }

      if (!providerId) {
        const draft = await createProviderDraft(profile);
        providerId = draft.id;
      } else {
        await updateProviderProfile(providerId, profile);
      }

      if (!providerId) throw new Error("Could not create the provider profile.");

      await upsertOffer(providerId, {
        service_type: service,
        price,
        available: true,
        min_charge: minCharge,
        notes,
      });

      if (!alreadyPublished) {
        await publishProvider(providerId);
      }

      await refresh();
      showToast(
        alreadyPublished ? "Provider profile updated" : "You are live as a provider",
        "success",
      );
      router.replace("/provider");
    } catch (error: any) {
      showToast(providerErrorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: insets.top + 12,
          paddingBottom: 40,
        }}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={8}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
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
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.text }]}>
              {isDraft
                ? "Finish provider setup"
                : alreadyPublished
                  ? "Provider profile"
                  : "Become a provider"}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              One screen: your business, one offer, then publish.
            </Text>
          </View>
        </View>

        {!ready ? (
          <View style={styles.list}>
            <Skeleton height={140} radius={16} />
            <Skeleton height={220} radius={16} />
          </View>
        ) : !configured || !isSignedIn ? (
          <Notice
            icon="account-lock-outline"
            title="Sign in first"
            body={
              configured
                ? "A provider profile belongs to your account, so sign in before creating one."
                : "Supabase is not configured. Add the keys to .env, then restart the bundler."
            }
            actionLabel={configured ? "Sign in" : "Back"}
            onAction={() =>
              configured ? router.push("/auth") : router.back()
            }
            colors={colors}
          />
        ) : alreadyPublished ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.cardIcon,
                { backgroundColor: withAlpha(colors.primary, isDark ? 0.22 : 0.14) },
              ]}
            >
              <MaterialCommunityIcons
                name="check-decagram-outline"
                size={22}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              You are already a provider
            </Text>
            <Text style={[styles.cardBody, { color: colors.textMuted }]}>
              “{providerLink?.name}” is published and visible to farmers. Edit the
              profile or its offers from the workspace.
            </Text>
            <View style={styles.chipRow}>
              <ActionChip
                label="Offers"
                icon="tag-outline"
                onPress={() => router.push("/provider/offers")}
                colors={colors}
              />
              <ActionChip
                label="Profile"
                icon="account-edit-outline"
                onPress={() => router.push("/provider/profile")}
                colors={colors}
              />
              <ActionChip
                label="Inbox"
                icon="inbox-outline"
                onPress={() => router.replace("/provider")}
                colors={colors}
              />
            </View>
          </View>
        ) : (
          <>
            <View
              style={[
                styles.stepCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                1 · Business profile
              </Text>

              <FormField
                label="Business name"
                placeholder="Karim Machinery"
                value={name}
                onChangeText={setName}
                maxLength={60}
                autoFocus={!isDraft}
              />

              <FormField
                label="Description"
                placeholder="What do you offer and where?"
                value={description}
                onChangeText={setDescription}
                maxLength={280}
                multiline
              />

              <FormField
                label="Address (village / bazar)"
                placeholder="Badarganj, Rangpur"
                value={address}
                onChangeText={setAddress}
                maxLength={120}
              />

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <FormField
                    label="Years of experience"
                    placeholder="5"
                    keyboardType="numeric"
                    value={yearsText}
                    onChangeText={setYearsText}
                    maxLength={3}
                  />
                </View>
                <View style={styles.col}>
                  <FormField
                    label="Service radius (km)"
                    placeholder="15"
                    keyboardType="numeric"
                    value={radiusText}
                    onChangeText={setRadiusText}
                    maxLength={3}
                  />
                </View>
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Languages
              </Text>
              <View style={styles.chipRow}>
                {LANGUAGES.map((language) => (
                  <ChoiceChip
                    key={language.id}
                    label={language.label}
                    active={languages.includes(language.id)}
                    onPress={() => toggleLanguage(language.id)}
                    colors={colors}
                  />
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Hub location
              </Text>
              <LocationCard
                label="Provider hub"
                location={hub}
                source={hubSource}
                onPress={() => setPickerOpen(true)}
              />
              <Text style={[styles.coordHint, { color: colors.textMuted }]}>
                Farmers see the road distance from their land to this point. Use
                GPS, drag the map, or type the coordinates.
              </Text>
            </View>

            <View
              style={[
                styles.stepCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                2 · One offer
              </Text>

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Service
              </Text>
              <View style={styles.chipRow}>
                {SERVICES.map((entry) => {
                  const accent = getServiceAccent(entry, mode);
                  const active = entry.id === service;
                  return (
                    <Pressable
                      key={entry.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setService(entry.id)}
                      style={[
                        styles.serviceChip,
                        {
                          backgroundColor: active
                            ? withAlpha(accent, isDark ? 0.28 : 0.16)
                            : colors.chip,
                          borderColor: active ? accent : colors.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={entry.icon}
                        size={15}
                        color={active ? accent : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.choiceText,
                          { color: active ? accent : colors.text },
                        ]}
                      >
                        {entry.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <FormField
                label={`Price per ${selectedService.unit === "kg" ? "kg" : "acre"} (Tk)`}
                placeholder={selectedService.unit === "kg" ? "110" : "1500"}
                keyboardType="numeric"
                value={priceText}
                onChangeText={setPriceText}
              />

              <FormField
                label="Minimum charge (Tk, optional)"
                placeholder="500"
                keyboardType="numeric"
                value={minChargeText}
                onChangeText={setMinChargeText}
              />

              <FormField
                label="Offer notes (optional)"
                placeholder="Available in the morning, fuel included."
                value={notes}
                onChangeText={setNotes}
                maxLength={200}
                multiline
              />
            </View>

            <View
              style={[styles.summary, { backgroundColor: colors.primarySoft }]}
            >
              <MaterialCommunityIcons
                name="information-outline"
                size={16}
                color={colors.primary}
              />
              <Text style={[styles.summaryText, { color: colors.text }]}>
                Publishing makes this provider visible in farmer matches for{" "}
                {selectedService.label.toLowerCase()}.
              </Text>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void submit()}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: saving ? 0.6 : pressed ? 0.86 : 1,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <MaterialCommunityIcons
                  name="rocket-launch-outline"
                  size={18}
                  color={colors.onPrimary}
                />
              )}
              <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
                {alreadyPublished ? "Save profile" : "Publish provider"}
              </Text>
            </Pressable>

            <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
              Demo build: providers are marked “Unverified (demo)” until the pilot
              adds document checks.
            </Text>
          </>
        )}
      </ScrollView>

      <LocationPicker
        visible={pickerOpen}
        initial={hub}
        title="Provider hub"
        confirmLabel="Use this hub"
        onClose={() => setPickerOpen(false)}
        onPick={(picked) => {
          setHub({ lat: picked.lat, lng: picked.lng });
          setHubSource(sourceLabel(picked.source));
          setPickerOpen(false);
        }}
      />
    </View>
  );
}

function ChoiceChip({
  label,
  active,
  onPress,
  colors,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>["colors"];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.choiceChip,
        {
          backgroundColor: active ? colors.primary : colors.chip,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Text
        style={[
          styles.choiceText,
          { color: active ? colors.onPrimary : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ActionChip({
  label,
  icon,
  onPress,
  colors,
}: {
  label: string;
  icon: any;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>["colors"];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionChip,
        {
          backgroundColor: pressed ? colors.chip : colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={15} color={colors.text} />
      <Text style={[styles.choiceText, { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

function Notice({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  colors,
}: {
  icon: any;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
  colors: ReturnType<typeof useAppTheme>["colors"];
}) {
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.cardIcon, { backgroundColor: colors.chip }]}>
        <MaterialCommunityIcons name={icon} size={22} color={colors.textMuted} />
      </View>
      <Text style={[styles.cardTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.cardBody, { color: colors.textMuted }]}>{body}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onAction}
        style={({ pressed }) => [
          styles.primaryButton,
          {
            backgroundColor: colors.primary,
            opacity: pressed ? 0.86 : 1,
            alignSelf: "stretch",
          },
        ]}
      >
        <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1 },
  title: { fontSize: 22, fontWeight: "800" },
  subtitle: { fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  list: { gap: 12 },
  stepCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 15, fontWeight: "800" },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  twoCol: { flexDirection: "row", gap: 10 },
  col: { flex: 1 },
  coordHint: { fontSize: 11, lineHeight: 15, marginTop: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  choiceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  serviceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  choiceText: { fontSize: 12.5, fontWeight: "700" },
  actionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
  },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    padding: 12,
    marginBottom: 4,
  },
  summaryText: { fontSize: 12, lineHeight: 17, fontWeight: "600", flex: 1 },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 14,
  },
  primaryButtonText: { fontSize: 14.5, fontWeight: "800" },
  disclaimer: {
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 14,
    textAlign: "center",
  },
  card: { borderWidth: 1, borderRadius: 18, padding: 18, marginTop: 6 },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16.5, fontWeight: "800" },
  cardBody: { fontSize: 12.5, lineHeight: 18, marginTop: 6 },
});
