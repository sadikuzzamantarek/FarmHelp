import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";
import { formatLatLng, type LatLng } from "@/utils/geoBounds";

/**
 * Read-only hub/location row used by the provider screens.
 * Tapping it opens the shared `LocationPicker` (GPS / map / manual).
 */
export function LocationCard({
  label = "Hub location",
  location,
  source,
  onPress,
}: {
  label?: string;
  location: LatLng;
  source?: string | null;
  onPress: () => void;
}) {
  const { colors, isDark } = useAppTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${formatLatLng(location)}. Change location`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.chip,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor: withAlpha(colors.primary, isDark ? 0.24 : 0.14),
          },
        ]}
      >
        <MaterialCommunityIcons
          name="map-marker-radius-outline"
          size={20}
          color={colors.primary}
        />
      </View>

      <View style={styles.text}>
        <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[styles.coords, { color: colors.text }]}>
          {formatLatLng(location)}
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {source ?? "Tap to choose on the map or with GPS"}
        </Text>
      </View>

      <View
        style={[
          styles.action,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.actionText, { color: colors.primary }]}>Change</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    marginTop: 14,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1 },
  label: {
    fontSize: 10.5,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  coords: { fontSize: 14, fontWeight: "800", marginTop: 1 },
  meta: { fontSize: 11, fontWeight: "600", marginTop: 1 },
  action: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  actionText: { fontSize: 11, fontWeight: "800" },
});
