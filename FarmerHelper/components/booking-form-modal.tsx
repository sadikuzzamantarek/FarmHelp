import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { InlineNotice } from "@/components/inline-notice";
import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";
import { useToast } from "@/contexts/toast";
import { createBooking, type Booking } from "@/services/bookings";
import { bookingSaveErrorMessage } from "@/utils/sheetFeedback";

type BookingFormModalProps = {
  visible: boolean;
  providerId: string | null;
  providerName: string;
  serviceType: string;
  serviceLabel: string;
  unit: "acre" | "kg";
  quantity: number;
  unitPrice: number | null;
  seedId?: string | null;
  seedLabel?: string | null;
  distanceKm: number | null;
  travelCostPerKm: number;
  distanceKind?: string | null;
  landId?: string | null;
  landName?: string | null;
  farmerName: string;
  onClose: () => void;
  onCreated: (booking: Booking) => void;
};

const money = (value: number) => `${Math.round(value)} Tk`;

export function BookingFormModal({
  visible,
  providerId,
  providerName,
  serviceType,
  serviceLabel,
  unit,
  quantity,
  unitPrice,
  seedId = null,
  seedLabel = null,
  distanceKm,
  travelCostPerKm,
  distanceKind = null,
  landId = null,
  landName = null,
  farmerName,
  onClose,
  onCreated,
}: BookingFormModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { showToast } = useToast();

  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  /** Sheet-local feedback: a root-view toast is hidden behind the modal. */
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setNote("");
      setSubmitting(false);
      setNotice(null);
    }
  }, [visible]);

  const serviceCost =
    unitPrice != null && Number.isFinite(unitPrice) ? unitPrice * quantity : null;
  const travelCost =
    distanceKm != null ? distanceKm * (travelCostPerKm || 0) : null;
  const totalCost =
    serviceCost != null && travelCost != null ? serviceCost + travelCost : null;

  const quantityText = useMemo(
    () => `${Number(quantity.toFixed(2))} ${unit === "kg" ? "kg" : "acres"}`,
    [quantity, unit],
  );

  const submit = async () => {
    if (!providerId) return;
    if (unitPrice == null || serviceCost == null || totalCost == null) {
      setNotice("This provider has no valid price for the service.");
      return;
    }
    setNotice(null);
    setSubmitting(true);
    try {
      const booking = await createBooking({
        providerId,
        serviceType,
        seedType: seedId,
        quantity,
        landId,
        distanceKm,
        distanceKind,
        serviceCostTk: serviceCost,
        travelCostTk: travelCost,
        totalCostTk: totalCost,
        farmerName,
        note,
        priceSnapshot: {
          service_type: serviceType,
          seed_type: seedId,
          seed_label: seedLabel,
          unit,
          unit_price_tk: unitPrice,
          quantity,
          service_cost_tk: serviceCost,
          travel_cost_per_km_tk: travelCostPerKm,
          travel_cost_tk: travelCost,
          total_cost_tk: totalCost,
          distance_km: distanceKm,
          distance_kind: distanceKind,
          land_id: landId,
          land_name: landName,
          captured_at: new Date().toISOString(),
        },
      });
      showToast(`Request sent to ${providerName}`, "success");
      onCreated(booking);
      onClose();
    } catch (error: any) {
      setNotice(bookingSaveErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close booking form"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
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
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.headerRow}>
              <View
                style={[
                  styles.headerIcon,
                  {
                    backgroundColor: withAlpha(
                      colors.accent,
                      isDark ? 0.22 : 0.14,
                    ),
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="calendar-check-outline"
                  size={22}
                  color={colors.accent}
                />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.text }]}>
                  Request booking
                </Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                  {providerName} will accept or decline. Nothing is paid in the
                  app.
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.chip, borderColor: colors.border },
              ]}
            >
              <Row
                label="Service"
                value={
                  serviceType === "seed" && seedLabel
                    ? `${serviceLabel} · ${seedLabel}`
                    : serviceLabel
                }
                colors={colors}
              />
              <Row label="Quantity" value={quantityText} colors={colors} />
              {landName ? (
                <Row label="Land" value={landName} colors={colors} />
              ) : null}
              <Row
                label="Distance"
                value={
                  distanceKm != null
                    ? `${distanceKm.toFixed(1)} km${
                        distanceKind === "road" ? " by road" : ""
                      }`
                    : "—"
                }
                colors={colors}
              />
              <Row
                label={unit === "kg" ? "Seed price" : "Service price"}
                value={
                  unitPrice != null
                    ? `${money(unitPrice)} / ${unit === "kg" ? "kg" : "acre"}`
                    : "—"
                }
                colors={colors}
              />
              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />
              <Row
                label="Service cost"
                value={serviceCost != null ? money(serviceCost) : "—"}
                colors={colors}
              />
              <Row
                label="Travel cost"
                value={travelCost != null ? money(travelCost) : "—"}
                colors={colors}
              />
              <Row
                label="Total (estimated)"
                value={totalCost != null ? money(totalCost) : "—"}
                colors={colors}
                strong
              />
            </View>

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Note for the provider (optional)
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.noteInput,
                {
                  backgroundColor: colors.chip,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
              placeholder="e.g. Plough before Friday morning"
              placeholderTextColor={colors.textMuted}
              value={note}
              onChangeText={(value) => {
                setNote(value);
                if (notice) setNotice(null);
              }}
              multiline
              maxLength={280}
            />

            <Text style={[styles.disclaimer, { color: colors.textMuted }]}>
              The price is a snapshot of today&apos;s demo data. Contact details
              appear after the provider accepts.
            </Text>

            {notice ? <InlineNotice message={notice} /> : null}

            <Pressable
              accessibilityRole="button"
              disabled={submitting}
              onPress={submit}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: submitting ? 0.6 : pressed ? 0.86 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <MaterialCommunityIcons
                  name="send-outline"
                  size={18}
                  color={colors.onPrimary}
                />
              )}
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                {submitting ? "Sending…" : "Send request"}
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={onClose}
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
  );
}

function Row({
  label,
  value,
  colors,
  strong = false,
}: {
  label: string;
  value: string;
  colors: { text: string; textMuted: string };
  strong?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text
        style={[
          styles.rowLabel,
          { color: strong ? colors.text : colors.textMuted },
          strong && styles.rowLabelStrong,
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.rowValue,
          { color: colors.text },
          strong && styles.rowValueStrong,
        ]}
        numberOfLines={2}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "90%",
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1 },
  title: { fontSize: 19, fontWeight: "800" },
  subtitle: { fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  summaryCard: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 5,
  },
  rowLabel: { fontSize: 12.5, fontWeight: "600", flexShrink: 1 },
  rowLabelStrong: { fontWeight: "800" },
  rowValue: {
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
    flexShrink: 1,
  },
  rowValueStrong: { fontSize: 15, fontWeight: "800" },
  divider: { height: 1, marginVertical: 6 },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontWeight: "600",
  },
  noteInput: { minHeight: 76, textAlignVertical: "top" },
  disclaimer: { fontSize: 11.5, lineHeight: 16, marginTop: 12 },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 16,
  },
  primaryButtonText: { fontSize: 14.5, fontWeight: "800" },
  cancelButton: { alignItems: "center", paddingVertical: 12 },
  cancelText: { fontSize: 13, fontWeight: "700" },
});
