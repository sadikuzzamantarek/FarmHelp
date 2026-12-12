import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { StyleSheet, Text, View } from "react-native";

import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";

type NoticeTone = "error" | "warning";

type InlineNoticeProps = {
  message: string;
  tone?: NoticeTone;
};

const ICONS = {
  error: "alert-circle-outline",
  warning: "alert-outline",
} as const;

/**
 * Feedback shown *inside* a modal sheet.
 *
 * The app-wide toast lives in the root view, which Android draws behind an open
 * `Modal`. Anything that fails while a sheet is open must therefore explain
 * itself here, otherwise the primary button looks dead.
 */
export function InlineNotice({ message, tone = "error" }: InlineNoticeProps) {
  const { colors, isDark } = useAppTheme();
  const toneColor = tone === "warning" ? colors.accent : colors.danger;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.box,
        {
          backgroundColor: withAlpha(toneColor, isDark ? 0.18 : 0.1),
          borderColor: withAlpha(toneColor, 0.45),
        },
      ]}
    >
      <MaterialCommunityIcons name={ICONS[tone]} size={16} color={toneColor} />
      <Text style={[styles.text, { color: toneColor }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 14,
  },
  text: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: "700",
  },
});
