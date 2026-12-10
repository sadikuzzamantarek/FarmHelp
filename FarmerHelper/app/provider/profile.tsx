import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { useAppTheme } from "@/contexts/app-theme";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/contexts/toast";
import {
  providerErrorMessage,
  updateProviderProfile,
} from "@/services/provider";
import {
  parseOptionalNumber,
  validateProviderForm,
} from "@/utils/providerValidation";
import type { LatLng } from "@/utils/geoBounds";

const LANGUAGES = [
  { id: "bn", label: "বাংলা" },
  { id: "en", label: "English" },
];

export default function ProviderProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { ready, isSignedIn, providerLink, refresh } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [yearsText, setYearsText] = useState("");
  const [radiusText, setRadiusText] = useState("15");
  const [languages, setLanguages] = useState<string[]>(["bn", "en"]);
  const [hub, setHub] = useState<LatLng>({ lat: 25.7439, lng: 89.2752 });
  const [hubSource, setHubSource] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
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
  }, [providerLink]);

  const toggleLanguage = (id: string) => {
    setLanguages((current) => {
      if (current.includes(id)) {
        const next = current.filter((entry) => entry !== id);
        return next.length ? next : current;
      }
      return [...current, id];
    });
  };

  const save = async () => {
    if (!providerLink) return;

    const lat = hub.lat;
    const lng = hub.lng;
    const yearsExperience = parseOptionalNumber(yearsText);
    const serviceRadiusKm = Number(radiusText.replace(",", "."));

    // Reuse the same rules as onboarding; price is not edited on this screen.
    const errors = validateProviderForm({
      name,
      lat,
      lng,
      yearsExperience,
      serviceRadiusKm,
      price: 1,
      minCharge: null,
    });
    if (errors.length) {
      showToast(errors[0], "error");
      return;
    }

    setSaving(true);
    try {
      await updateProviderProfile(providerLink.id, {
        name,
        lat,
        lng,
        description,
        address,
        languages,
        yearsExperience,
        serviceRadiusKm,
      });
      await refresh();
      showToast("Profile saved", "success");
      router.back();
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
              router.canGoBack() ? router.back() : router.replace("/provider")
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
              Provider profile
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {providerLink
                ? `${providerLink.id} · ${providerLink.published ? "published" : "draft"}`
                : "Edit your business details."}
            </Text>
          </View>
        </View>

        {!ready ? (
          <Skeleton height={220} radius={16} />
        ) : !isSignedIn || !providerLink ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              No provider profile yet
            </Text>
            <Text style={[styles.cardBody, { color: colors.textMuted }]}>
              Create and publish a provider profile first; this screen then edits
              it.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace("/provider/become")}
              style={[
                styles.primaryButton,
                { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                Become a provider
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <FormField
                label="Business name"
                value={name}
                onChangeText={setName}
                maxLength={60}
              />
              <FormField
                label="Description"
                value={description}
                onChangeText={setDescription}
                maxLength={280}
                multiline
              />
              <FormField
                label="Address"
                value={address}
                onChangeText={setAddress}
                maxLength={120}
              />
              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <FormField
                    label="Years of experience"
                    keyboardType="numeric"
                    value={yearsText}
                    onChangeText={setYearsText}
                    maxLength={3}
                  />
                </View>
                <View style={styles.col}>
                  <FormField
                    label="Service radius (km)"
                    keyboardType="numeric"
                    value={radiusText}
                    onChangeText={setRadiusText}
                    maxLength={3}
                  />
                </View>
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
                Farmers see the road distance from their land to this point.
              </Text>

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Languages
              </Text>
              <View style={styles.chipRow}>
                {LANGUAGES.map((language) => {
                  const active = languages.includes(language.id);
                  return (
                    <Pressable
                      key={language.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => toggleLanguage(language.id)}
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
                        {language.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void save()}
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
                  name="content-save-outline"
                  size={18}
                  color={colors.onPrimary}
                />
              )}
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                Save changes
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/provider/offers")}
              style={styles.linkButton}
            >
              <Text style={[styles.linkText, { color: colors.primary }]}>
                Manage offers and availability
              </Text>
            </Pressable>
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
  card: { borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 16.5, fontWeight: "800" },
  cardBody: { fontSize: 12.5, lineHeight: 18, marginTop: 6 },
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
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  choiceText: { fontSize: 12.5, fontWeight: "700" },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 4,
  },
  primaryButtonText: { fontSize: 14.5, fontWeight: "800" },
  linkButton: { alignItems: "center", paddingVertical: 12, marginTop: 2 },
  linkText: { fontSize: 12.5, fontWeight: "800" },
});
