import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormField } from "@/components/form-field";
import { Skeleton } from "@/components/skeleton";
import { withAlpha } from "@/constants/app-theme";
import {
  SERVICES,
  getServiceAccent,
  type ServiceDefinition,
  type ServiceId,
} from "@/constants/services";
import { useAppTheme } from "@/contexts/app-theme";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/contexts/toast";
import {
  listMyOffers,
  providerErrorMessage,
  setOfferAvailability,
  upsertOffer,
  type ProviderOffer,
} from "@/services/provider";
import { parseOptionalNumber } from "@/utils/providerValidation";

export default function ProviderOffersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, mode, isDark } = useAppTheme();
  const { ready, isSignedIn, providerLink } = useAuth();
  const { showToast } = useToast();

  const [offers, setOffers] = useState<ProviderOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyService, setBusyService] = useState<string | null>(null);

  const [editing, setEditing] = useState<ServiceDefinition | null>(null);
  const [service, setService] = useState<ServiceId>("tractor");
  const [priceText, setPriceText] = useState("");
  const [minChargeText, setMinChargeText] = useState("");
  const [notes, setNotes] = useState("");
  const [available, setAvailable] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!providerLink) {
      setOffers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setOffers(await listMyOffers(providerLink.id));
    } catch (err: any) {
      setError(providerErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [providerLink]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const offerFor = (id: ServiceId) =>
    offers.find((entry) => entry.service_type === id) ?? null;

  const openEditor = (definition: ServiceDefinition) => {
    const existing = offerFor(definition.id);
    setEditing(definition);
    setService(definition.id);
    setPriceText(existing ? String(existing.price) : "");
    setMinChargeText(
      existing?.min_charge == null ? "" : String(existing.min_charge),
    );
    setNotes(existing?.notes ?? "");
    setAvailable(existing ? existing.available !== false : true);
    setSaving(false);
  };

  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
  };

  const saveOffer = async () => {
    if (!providerLink || !editing) return;
    const price = Number(priceText.replace(",", "."));
    if (!Number.isFinite(price) || price <= 0) {
      showToast("Enter a price greater than zero.", "error");
      return;
    }
    const minCharge = parseOptionalNumber(minChargeText);
    if (minCharge != null && minCharge < 0) {
      showToast("Minimum charge cannot be negative.", "error");
      return;
    }

    setSaving(true);
    try {
      await upsertOffer(providerLink.id, {
        service_type: service,
        price,
        available,
        min_charge: minCharge,
        notes,
      });
      showToast("Offer saved", "success");
      setEditing(null);
      await load();
    } catch (err: any) {
      showToast(providerErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (
    definition: ServiceDefinition,
    next: boolean,
  ) => {
    if (!providerLink) return;
    const existing = offerFor(definition.id);
    if (!existing) return;
    setBusyService(definition.id);
    // Optimistic: the switch must feel instant on a demo.
    setOffers((current) =>
      current.map((entry) =>
        entry.service_type === definition.id
          ? { ...entry, available: next }
          : entry,
      ),
    );
    try {
      await setOfferAvailability(providerLink.id, definition.id, next);
      showToast(
        next
          ? `${definition.label} is available`
          : `${definition.label} is paused`,
        "info",
      );
    } catch (err: any) {
      setOffers((current) =>
        current.map((entry) =>
          entry.service_type === definition.id
            ? { ...entry, available: !next }
            : entry,
        ),
      );
      showToast(providerErrorMessage(err), "error");
    } finally {
      setBusyService(null);
    }
  };

  const offeredCount = useMemo(
    () => offers.filter((entry) => entry.available !== false).length,
    [offers],
  );

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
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
              Offers and availability
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {providerLink
                ? `${providerLink.name} · ${offeredCount} available`
                : "Manage what you offer."}
            </Text>
          </View>
        </View>

        {!ready ? (
          <View style={styles.list}>
            <Skeleton height={110} radius={16} />
            <Skeleton height={110} radius={16} />
          </View>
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
              Publish a provider profile first, then add one offer per service.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.replace("/provider/become")}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                Become a provider
              </Text>
            </Pressable>
          </View>
        ) : error ? (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Could not load offers
            </Text>
            <Text style={[styles.cardBody, { color: colors.textMuted }]}>
              {error}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void load()}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
            >
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                Try again
              </Text>
            </Pressable>
          </View>
        ) : loading ? (
          <View style={styles.list}>
            <Skeleton height={110} radius={16} />
            <Skeleton height={110} radius={16} />
          </View>
        ) : (
          <View style={styles.list}>
            {SERVICES.map((definition) => {
              const offer = offerFor(definition.id);
              const accent = getServiceAccent(definition, mode);
              const isAvailable = offer ? offer.available !== false : false;
              return (
                <View
                  key={definition.id}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.offerTop}>
                    <View
                      style={[
                        styles.offerIcon,
                        {
                          backgroundColor: withAlpha(
                            accent,
                            isDark ? 0.22 : 0.14,
                          ),
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={definition.icon}
                        size={22}
                        color={accent}
                      />
                    </View>
                    <View style={styles.offerText}>
                      <Text style={[styles.offerName, { color: colors.text }]}>
                        {definition.label}
                      </Text>
                      <Text style={[styles.offerMeta, { color: colors.textMuted }]}>
                        {offer
                          ? `Tk ${Number(offer.price).toFixed(0)} per ${
                              definition.unit === "kg" ? "kg" : "acre"
                            }`
                          : "Not offered yet"}
                      </Text>
                      {offer?.min_charge != null ? (
                        <Text
                          style={[styles.offerMeta, { color: colors.textMuted }]}
                        >
                          Min charge Tk {Number(offer.min_charge).toFixed(0)}
                        </Text>
                      ) : null}
                    </View>
                    {offer ? (
                      <View style={styles.switchWrap}>
                        {busyService === definition.id ? (
                          <ActivityIndicator size="small" color={accent} />
                        ) : (
                          <Switch
                            accessibilityLabel={`${definition.label} availability`}
                            value={isAvailable}
                            onValueChange={(next) =>
                              void toggleAvailability(definition, next)
                            }
                            trackColor={{
                              false: colors.border,
                              true: withAlpha(accent, 0.5),
                            }}
                            thumbColor={isAvailable ? accent : colors.surface}
                          />
                        )}
                        <Text
                          style={[styles.switchLabel, { color: colors.textMuted }]}
                        >
                          {isAvailable ? "Available" : "Paused"}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {offer?.notes ? (
                    <Text style={[styles.notes, { color: colors.textMuted }]}>
                      “{offer.notes}”
                    </Text>
                  ) : null}

                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openEditor(definition)}
                    style={({ pressed }) => [
                      styles.editButton,
                      {
                        borderColor: colors.border,
                        backgroundColor: pressed ? colors.chip : "transparent",
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={offer ? "pencil-outline" : "plus"}
                      size={16}
                      color={colors.text}
                    />
                    <Text style={[styles.editText, { color: colors.text }]}>
                      {offer ? "Edit offer" : "Add this offer"}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            <Text style={[styles.footnote, { color: colors.textMuted }]}>
              Only available offers are used in farmer matching. Seed offers use
              the base per-kg price; demo variety prices stay with the seeded
              providers.
            </Text>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={editing != null}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeEditor}
      >
        <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close offer form"
            style={StyleSheet.absoluteFill}
            onPress={closeEditor}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <ScrollView keyboardShouldPersistTaps="handled">
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {editing ? `Edit ${editing.label.toLowerCase()} offer` : "Offer"}
              </Text>

              <Text style={[styles.label, { color: colors.textMuted }]}>
                Service
              </Text>
              <View style={styles.chipRow}>
                {SERVICES.map((entry) => {
                  const active = entry.id === service;
                  const accent = getServiceAccent(entry, mode);
                  return (
                    <Pressable
                      key={entry.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setService(entry.id)}
                      style={[
                        styles.choiceChip,
                        {
                          backgroundColor: active
                            ? withAlpha(accent, isDark ? 0.28 : 0.16)
                            : colors.chip,
                          borderColor: active ? accent : colors.border,
                        },
                      ]}
                    >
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
                label={`Price per ${
                  SERVICES.find((entry) => entry.id === service)?.unit === "kg"
                    ? "kg"
                    : "acre"
                } (Tk)`}
                keyboardType="numeric"
                value={priceText}
                onChangeText={setPriceText}
                autoFocus
              />
              <FormField
                label="Minimum charge (Tk, optional)"
                keyboardType="numeric"
                value={minChargeText}
                onChangeText={setMinChargeText}
              />
              <FormField
                label="Notes (optional)"
                value={notes}
                onChangeText={setNotes}
                maxLength={200}
                multiline
              />

              <View style={styles.availableRow}>
                <Text style={[styles.availableLabel, { color: colors.text }]}>
                  Available for matching
                </Text>
                <Switch
                  value={available}
                  onValueChange={setAvailable}
                  trackColor={{ false: colors.border, true: colors.primarySoft }}
                  thumbColor={available ? colors.primary : colors.surface}
                />
              </View>

              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void saveOffer()}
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
                  Save offer
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={closeEditor}
                style={styles.cancelButton}
              >
                <Text style={[styles.cancelText, { color: colors.textMuted }]}>
                  Cancel
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  card: { borderWidth: 1, borderRadius: 18, padding: 14 },
  offerTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  offerIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  offerText: { flex: 1 },
  offerName: { fontSize: 15.5, fontWeight: "800" },
  offerMeta: { fontSize: 12, marginTop: 2, fontWeight: "600" },
  switchWrap: { alignItems: "center", gap: 2 },
  switchLabel: { fontSize: 9.5, fontWeight: "700" },
  notes: { fontSize: 12.5, lineHeight: 18, marginTop: 10, fontStyle: "italic" },
  editButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    marginTop: 12,
  },
  editText: { fontSize: 12.5, fontWeight: "800" },
  footnote: {
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 6,
  },
  cardTitle: { fontSize: 16.5, fontWeight: "800" },
  cardBody: { fontSize: 12.5, lineHeight: 18, marginTop: 6 },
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
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 19, fontWeight: "800" },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    marginTop: 14,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  choiceChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  choiceText: { fontSize: 12.5, fontWeight: "700" },
  availableRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
  },
  availableLabel: { fontSize: 13.5, fontWeight: "700" },
  cancelButton: { alignItems: "center", paddingVertical: 12 },
  cancelText: { fontSize: 13, fontWeight: "700" },
});
