import { Text, TextInput, View, type TextInputProps } from "react-native";
import { StyleSheet } from "react-native";

import { useAppTheme } from "@/contexts/app-theme";

/** Theme-aware label + text input used by the provider screens. */
export function FormField({
  label,
  hint,
  ...inputProps
}: TextInputProps & { label: string; hint?: string }) {
  const { colors } = useAppTheme();
  return (
    <View>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          {
            backgroundColor: colors.chip,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
      />
      {hint ? (
        <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
  hint: { fontSize: 11, lineHeight: 15, marginTop: 4 },
});
