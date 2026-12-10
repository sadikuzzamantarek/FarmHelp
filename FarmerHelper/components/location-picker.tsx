import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Constants from "expo-constants";
import React, {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormField } from "@/components/form-field";
import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";
import {
  formatAccuracy,
  getCurrentLocation,
  openAppLocationSettings,
} from "@/services/location";
import {
  formatLatLng,
  isInsideDemoArea,
  parseCoordinate,
  type LatLng,
} from "@/utils/geoBounds";
import { haversineKm } from "@/utils/geoEngine";

/**
 * One location picker for every role: GPS, map crosshair, or typed coordinates.
 *
 * Rules:
 * - GPS only moves the map; the user can always pan/zoom to refine.
 * - Nothing is committed until "Use this point" is tapped.
 * - The map is lazy-loaded because MapLibre is a native module.
 */

export type PickedLocation = {
  lat: number;
  lng: number;
  source: "gps" | "map" | "manual";
};

type PickerMode = "gps" | "map" | "manual";

type LocationPickerProps = {
  visible: boolean;
  initial?: LatLng | null;
  initialMode?: PickerMode;
  title?: string;
  confirmLabel?: string;
  onClose: () => void;
  onPick: (picked: PickedLocation) => void;
};

const DEFAULT_LOCATION: LatLng = { lat: 25.7439, lng: 89.2752 };

const IS_EXPO_GO = Constants.executionEnvironment === "storeClient";
const CAN_LOAD_NATIVE_MAP = !IS_EXPO_GO && Platform.OS !== "web";

const LazyLocationMap = CAN_LOAD_NATIVE_MAP
  ? React.lazy(() =>
      import("./location-map").then((module) => ({
        default: module.LocationMap,
      })),
    )
  : null;

export function sourceLabel(source: PickedLocation["source"]): string {
  switch (source) {
    case "gps":
      return "GPS";
    case "map":
      return "Picked on map";
    default:
      return "Entered manually";
  }
}

type BoundaryProps = { children: ReactNode; fallback: ReactNode };
type BoundaryState = { failed: boolean };

class MapBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };
  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function LocationPicker({
  visible,
  initial = null,
  initialMode = "gps",
  title = "Choose a location",
  confirmLabel = "Use this point",
  onClose,
  onPick,
}: LocationPickerProps) {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();

  const [mode, setMode] = useState<PickerMode>(initialMode);
  const [draft, setDraft] = useState<LatLng>(initial ?? DEFAULT_LOCATION);
  const [mapStart, setMapStart] = useState<LatLng>(initial ?? DEFAULT_LOCATION);
  const [mapKey, setMapKey] = useState(0);

  const [gpsFix, setGpsFix] = useState<
    (LatLng & { accuracy: number | null }) | null
  >(null);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsDenied, setGpsDenied] = useState(false);

  const [manualLat, setManualLat] = useState("");
  const [manualLng, setManualLng] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Reset on every open so a cancelled pick never leaks into the next one.
  const startLat = initial?.lat ?? DEFAULT_LOCATION.lat;
  const startLng = initial?.lng ?? DEFAULT_LOCATION.lng;

  useEffect(() => {
    if (!visible) return;
    const start = { lat: startLat, lng: startLng };
    setMode(initialMode);
    setDraft(start);
    setMapStart(start);
    setMapKey((key) => key + 1);
    setManualLat(start.lat.toFixed(5));
    setManualLng(start.lng.toFixed(5));
    setGpsFix(null);
    setGpsBusy(false);
    setGpsError(null);
    setGpsDenied(false);
    setError(null);
  }, [visible, initialMode, startLat, startLng]);

  const jumpTo = (point: LatLng) => {
    setDraft(point);
    setMapStart(point);
    setMapKey((key) => key + 1);
  };

  const switchMode = (next: PickerMode) => {
    setMode(next);
    setError(null);
    if (next === "manual") {
      setManualLat(draft.lat.toFixed(5));
      setManualLng(draft.lng.toFixed(5));
    }
  };

  const locate = async () => {
    setGpsBusy(true);
    setGpsError(null);
    setGpsDenied(false);

    const result = await getCurrentLocation();
    setGpsBusy(false);

    if (!result.ok) {
      setGpsError(result.message);
      setGpsDenied(result.code === "denied");
      return;
    }

    const fix = {
      lat: result.lat,
      lng: result.lng,
      accuracy: result.accuracy,
    };
    setGpsFix(fix);
    jumpTo({ lat: fix.lat, lng: fix.lng });
    setMode("map"); // fix first, then fine-tune on the map
  };

  const confirm = () => {
    if (mode === "manual") {
      const lat = parseCoordinate(manualLat);
      const lng = parseCoordinate(manualLng);
      if (lat == null || lng == null) {
        setError("Enter both latitude and longitude as numbers.");
        return;
      }
      const point = { lat, lng };
      if (!isInsideDemoArea(point)) {
        setError(
          "That point is outside the demo area (Bangladesh). Check the sign and the digits.",
        );
        return;
      }
      onPick({ ...point, source: "manual" });
      return;
    }

    if (!isInsideDemoArea(draft)) {
      setError(
        "Move the map inside the demo area (Bangladesh) before using this point.",
      );
      return;
    }

    const nearGpsFix = gpsFix
      ? haversineKm(draft, gpsFix) < 0.01 // within ~10 m
      : false;
    onPick({ ...draft, source: nearGpsFix ? "gps" : "map" });
  };

  const mapFallback = (
    <View style={[styles.mapFallback, { backgroundColor: colors.chip }]}>
      <MaterialCommunityIcons
        name="map-marker-off-outline"
        size={26}
        color={colors.textMuted}
      />
      <Text style={[styles.mapFallbackTitle, { color: colors.text }]}>
        Map preview needs the development build
      </Text>
      <Text style={[styles.mapFallbackBody, { color: colors.textMuted }]}>
        Use GPS or type the coordinates below — both work in Expo Go.
      </Text>
    </View>
  );

  const accuracyLabel = formatAccuracy(gpsFix?.accuracy);
  const tabs = useMemo(
    () =>
      [
        { id: "gps" as const, label: "GPS", icon: "crosshairs-gps" as const },
        { id: "map" as const, label: "Map", icon: "map-outline" as const },
        {
          id: "manual" as const,
          label: "Manual",
          icon: "pencil-outline" as const,
        },
      ],
    [],
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.screen,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + 10,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Use GPS, drag the map, or type the coordinates.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close location picker"
            hitSlop={10}
            onPress={onClose}
            style={[styles.closeButton, { backgroundColor: colors.chip }]}
          >
            <MaterialCommunityIcons
              name="close"
              size={20}
              color={colors.textMuted}
            />
          </Pressable>
        </View>

        <View
          style={[
            styles.segment,
            { backgroundColor: colors.chip, borderColor: colors.border },
          ]}
        >
          {tabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => switchMode(tab.id)}
                style={[
                  styles.segmentItem,
                  active && { backgroundColor: colors.surface },
                ]}
              >
                <MaterialCommunityIcons
                  name={tab.icon}
                  size={15}
                  color={active ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    styles.segmentText,
                    { color: active ? colors.text : colors.textMuted },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {mode === "gps" ? (
            <ScrollView
              contentContainerStyle={styles.gpsContent}
              showsVerticalScrollIndicator={false}
            >
              <View
                style={[
                  styles.gpsIcon,
                  {
                    backgroundColor: withAlpha(
                      colors.primary,
                      isDark ? 0.24 : 0.14,
                    ),
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="crosshairs-gps"
                  size={30}
                  color={colors.primary}
                />
              </View>

              <Text style={[styles.gpsTitle, { color: colors.text }]}>
                Use my current location
              </Text>
              <Text style={[styles.gpsBody, { color: colors.textMuted }]}>
                We ask the phone once. After the fix you can drag the map to
                fine-tune before confirming.
              </Text>

              {gpsFix ? (
                <View
                  style={[
                    styles.fixCard,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: withAlpha(colors.primary, 0.35),
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="check-circle-outline"
                    size={16}
                    color={colors.primary}
                  />
                  <View style={styles.fixText}>
                    <Text style={[styles.fixTitle, { color: colors.text }]}>
                      GPS fix {accuracyLabel ? `· ${accuracyLabel}` : ""}
                    </Text>
                    <Text style={[styles.fixMeta, { color: colors.textMuted }]}>
                      {formatLatLng(gpsFix)}
                    </Text>
                  </View>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                disabled={gpsBusy}
                onPress={() => void locate()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: gpsBusy ? 0.6 : pressed ? 0.86 : 1,
                  },
                ]}
              >
                {gpsBusy ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <MaterialCommunityIcons
                    name="crosshairs-gps"
                    size={18}
                    color={colors.onPrimary}
                  />
                )}
                <Text
                  style={[styles.primaryText, { color: colors.onPrimary }]}
                >
                  {gpsBusy ? "Getting GPS…" : "Get my location"}
                </Text>
              </Pressable>

              {gpsError ? (
                <View
                  style={[
                    styles.errorBox,
                    {
                      backgroundColor: withAlpha(colors.danger, 0.12),
                      borderColor: withAlpha(colors.danger, 0.4),
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={16}
                    color={colors.danger}
                  />
                  <Text style={[styles.errorText, { color: colors.danger }]}>
                    {gpsError}
                  </Text>
                </View>
              ) : null}

              {gpsDenied ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void openAppLocationSettings()}
                  style={styles.linkButton}
                >
                  <Text style={[styles.linkText, { color: colors.primary }]}>
                    Open app settings
                  </Text>
                </Pressable>
              ) : null}

              <Text style={[styles.hint, { color: colors.textMuted }]}>
                GPS is usually accurate to 5–20 m. Zoom in on the map to place
                the point exactly.
              </Text>
            </ScrollView>
          ) : null}

          {mode === "map" ? (
            <View style={styles.flex}>
              <View style={styles.mapWrap}>
                {LazyLocationMap ? (
                  <MapBoundary fallback={mapFallback}>
                    <Suspense fallback={mapFallback}>
                      <LazyLocationMap
                        key={mapKey}
                        initial={mapStart}
                        dark={isDark}
                        zoom={15}
                        onCenterChange={setDraft}
                      />
                    </Suspense>
                  </MapBoundary>
                ) : (
                  mapFallback
                )}

                {LazyLocationMap ? (
                  <View pointerEvents="none" style={styles.crosshair}>
                    <View
                      style={[
                        styles.crosshairRing,
                        {
                          borderColor: colors.primary,
                          backgroundColor: withAlpha(
                            colors.primary,
                            isDark ? 0.24 : 0.16,
                          ),
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.crosshairDot,
                          { backgroundColor: colors.primary },
                        ]}
                      />
                    </View>
                  </View>
                ) : null}

                <View
                  pointerEvents="none"
                  style={[
                    styles.coordPill,
                    { backgroundColor: colors.overlay },
                  ]}
                >
                  <Text style={styles.coordText}>{formatLatLng(draft)}</Text>
                </View>

                {gpsFix ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Back to the GPS point"
                    onPress={() => jumpTo(gpsFix)}
                    style={[
                      styles.backChip,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="crosshairs-gps"
                      size={13}
                      color={colors.primary}
                    />
                    <Text style={[styles.backChipText, { color: colors.text }]}>
                      Back to GPS point
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <Text style={[styles.mapHint, { color: colors.textMuted }]}>
                Drag the map to fine-tune. The crosshair is the point that will
                be used.
              </Text>
            </View>
          ) : null}

          {mode === "manual" ? (
            <ScrollView
              contentContainerStyle={styles.manualContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.gpsBody, { color: colors.textMuted }]}>
                Paste coordinates from Google Maps or a GPS device. Latitude
                first, then longitude.
              </Text>

              <FormField
                label="Latitude"
                placeholder="25.7439"
                keyboardType="numbers-and-punctuation"
                value={manualLat}
                onChangeText={(text) => {
                  setManualLat(text);
                  setError(null);
                }}
                autoFocus
              />
              <FormField
                label="Longitude"
                placeholder="89.2752"
                keyboardType="numbers-and-punctuation"
                value={manualLng}
                onChangeText={(text) => {
                  setManualLng(text);
                  setError(null);
                }}
              />

              <View
                style={[
                  styles.previewCard,
                  { backgroundColor: colors.chip, borderColor: colors.border },
                ]}
              >
                <MaterialCommunityIcons
                  name="map-marker-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={[styles.previewText, { color: colors.text }]}>
                  {(() => {
                    const lat = parseCoordinate(manualLat);
                    const lng = parseCoordinate(manualLng);
                    if (lat == null || lng == null) return "Enter both numbers";
                    return formatLatLng({ lat, lng });
                  })()}
                </Text>
              </View>
            </ScrollView>
          ) : null}
        </KeyboardAvoidingView>

        {mode !== "gps" ? (
          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            {error ? (
              <View
                style={[
                  styles.errorBox,
                  {
                    backgroundColor: withAlpha(colors.danger, 0.12),
                    borderColor: withAlpha(colors.danger, 0.4),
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
              onPress={confirm}
              style={({ pressed }) => [
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
            >
              <MaterialCommunityIcons
                name="check"
                size={18}
                color={colors.onPrimary}
              />
              <Text style={[styles.primaryText, { color: colors.onPrimary }]}>
                {confirmLabel}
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
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: 16 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  headerText: { flex: 1 },
  title: { fontSize: 22, fontWeight: "800", lineHeight: 28 },
  subtitle: { fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  segment: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    gap: 2,
    marginBottom: 14,
  },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 9,
    paddingVertical: 8,
  },
  segmentText: { fontSize: 12, fontWeight: "800" },
  gpsContent: { paddingBottom: 24, alignItems: "stretch" },
  gpsIcon: {
    width: 62,
    height: 62,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  gpsTitle: { fontSize: 19, fontWeight: "800" },
  gpsBody: { fontSize: 13, lineHeight: 19, marginTop: 6 },
  fixCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  fixText: { flex: 1 },
  fixTitle: { fontSize: 13, fontWeight: "800" },
  fixMeta: { fontSize: 12, fontWeight: "600", marginTop: 1 },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 16,
  },
  primaryText: { fontSize: 14.5, fontWeight: "800" },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    marginTop: 12,
  },
  errorText: { fontSize: 12, lineHeight: 17, fontWeight: "600", flex: 1 },
  linkButton: { alignItems: "center", paddingVertical: 10 },
  linkText: { fontSize: 12.5, fontWeight: "800" },
  hint: {
    fontSize: 11.5,
    lineHeight: 16,
    marginTop: 14,
    textAlign: "center",
  },
  mapWrap: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#DDE7D8",
  },
  mapFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 6,
  },
  mapFallbackTitle: { fontSize: 14, fontWeight: "800", textAlign: "center" },
  mapFallbackBody: { fontSize: 12, lineHeight: 17, textAlign: "center" },
  crosshair: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  crosshairRing: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2.5,
    alignItems: "center",
    justifyContent: "center",
  },
  crosshairDot: { width: 8, height: 8, borderRadius: 4 },
  coordPill: {
    position: "absolute",
    left: 10,
    bottom: 10,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  coordText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  backChip: {
    position: "absolute",
    right: 10,
    top: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  backChipText: { fontSize: 11, fontWeight: "700" },
  mapHint: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: "center",
    paddingVertical: 10,
  },
  manualContent: { paddingBottom: 24 },
  previewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 14,
  },
  previewText: { fontSize: 13, fontWeight: "700" },
  footer: { paddingTop: 4 },
  cancelButton: { alignItems: "center", paddingVertical: 10 },
  cancelText: { fontSize: 12.5, fontWeight: "700" },
});
