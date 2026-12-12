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
import { createLand, updateLand, type Land } from "@/services/lands";
import { landSaveErrorMessage } from "@/utils/sheetFeedback";
import {
  AREA_UNITS,
  fromAcres,
  isValidArea,
  toAcres,
  type AreaUnit,
} from "@/utils/units";

type LandFormModalProps = {
  visible: boolean;
  /** When set the modal edits an existing land. */
  initial?: Land | null;
  /** Required when creating: the map crosshair position. */
  location?: { lat: number; lng: number } | null;
  onClose: () => void;
  onSaved: (land?: Land) => void;
};

const TRIM = 2;

export function LandFormModal({
  visible,
  initial = null,
  location = null,
  onClose,
  onSaved,
}: LandFormModalProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [area, setArea] = useState("1");
  const [unit, setUnit] = useState<AreaUnit>("acre");
  const [saving, setSaving] = useState(false);
  /** Sheet-local feedback: a root-view toast is hidden behind the modal. */
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (initial) {
      setName(initial.name);
      setUnit(
        AREA_UNITS.some((entry) => entry.id === initial.displayUnit)
          ? (initial.displayUnit as AreaUnit)
          : "acre",
      );
      const displayUnit = AREA_UNITS.some(
        (entry) => entry.id === initial.displayUnit,
      )
        ? (initial.displayUnit as AreaUnit)
        : "acre";
      setArea(
        String(
          Number(fromAcres(initial.areaAcres, displayUnit).toFixed(TRIM)),
        ),
      );
    } else {
      setName("");
      setArea("1");
      setUnit("acre");
    }
    setSaving(false);
    setNotice(null);
  }, [visible, initial]);

  const parsedArea = useMemo(
    () => Number(String(area).replace(",", ".")),
    [area],
  );

  const acres = useMemo(() => {
    if (!isValidArea(parsedArea)) return null;
    try {
      return toAcres(parsedArea, unit);
    } catch {
      return null;
    }
  }, [parsedArea, unit]);

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNotice("Give the land a short name, e.g. North plot.");
      return;
    }
    if (acres == null) {
      setNotice("Enter a valid land area greater than zero.");
      return;
    }
    if (!initial && !location) {
      setNotice("Move the map to your land first.");
      return;
    }

    setNotice(null);
    setSaving(true);
    try {
      if (initial) {
        await updateLand(initial.id, {
          name: trimmed,
          areaAcres: acres,
          displayUnit: unit,
        });
        showToast(`Updated ${trimmed}`, "success");
        onSaved();
      } else if (location) {
        const land = await createLand({
          name: trimmed,
          lat: location.lat,
          lng: location.lng,
          areaAcres: acres,
          displayUnit: unit,
        });
        showToast(`Saved ${land.name}`, "success");
        onSaved(land);
      }
      onClose();
    } catch (error: any) {
      setNotice(landSaveErrorMessage(error));
    } finally {
      setSaving(false);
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
          accessibilityLabel="Close land form"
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
                      colors.primary,
                      isDark ? 0.22 : 0.14,
                    ),
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={initial ? "pencil-outline" : "map-marker-plus-outline"}
                  size={22}
                  color={colors.primary}
                />
              </View>
              <View style={styles.headerText}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {initial ? "Edit land" : "Save this land"}
                </Text>
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                  {initial
                    ? "Update the name or area."
                    : location
                      ? `At ${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`
                      : "Move the map to your land first."}
                </Text>
              </View>
            </View>

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Land name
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
              placeholder="North plot"
              placeholderTextColor={colors.textMuted}
              value={name}
              onChangeText={(value) => {
                setName(value);
                if (notice) setNotice(null);
              }}
              maxLength={60}
              autoFocus={!initial}
            />

            <Text style={[styles.label, { color: colors.textMuted }]}>
              Area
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
              keyboardType="numeric"
              placeholder="1"
              placeholderTextColor={colors.textMuted}
              value={area}
              onChangeText={(value) => {
                setArea(value);
                if (notice) setNotice(null);
              }}
            />

            <View style={styles.unitRow}>
              {AREA_UNITS.map((entry) => {
                const active = entry.id === unit;
                return (
                  <Pressable
                    key={entry.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setUnit(entry.id);
                      if (notice) setNotice(null);
                    }}
                    style={[
                      styles.unitChip,
                      {
                        backgroundColor: active ? colors.primary : colors.chip,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.unitText,
                        { color: active ? colors.onPrimary : colors.text },
                      ]}
                    >
                      {entry.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[styles.summary, { backgroundColor: colors.primarySoft }]}
            >
              <MaterialCommunityIcons
                name="ruler-square"
                size={15}
                color={colors.primary}
              />
              <Text style={[styles.summaryText, { color: colors.text }]}>
                {acres != null
                  ? `Stored as ${Number(acres.toFixed(3))} acres`
                  : "Enter a valid area"}
              </Text>
            </View>

            {notice ? <InlineNotice message={notice} /> : null}

            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={save}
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
              <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>
                {initial ? "Save changes" : "Save land"}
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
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
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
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
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: "600",
  },
  unitRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  unitChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  unitText: { fontSize: 12.5, fontWeight: "700" },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  summaryText: { fontSize: 12.5, fontWeight: "700", flex: 1 },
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
