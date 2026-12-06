import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LandFormModal } from "@/components/land-form-modal";
import { Skeleton } from "@/components/skeleton";
import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/contexts/toast";
import { archiveLand, listLands, type Land } from "@/services/lands";
import { formatArea, type AreaUnit } from "@/utils/units";

export default function LandsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { user, isSignedIn, ready, configured } = useAuth();
  const { showToast } = useToast();

  const [lands, setLands] = useState<Land[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Land | null>(null);

  const load = useCallback(async () => {
    if (!isSignedIn) {
      setLands([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await listLands();
      setLands(rows);
    } catch (err: any) {
      setError(err?.message ?? "Could not load your lands");
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const archive = (land: Land) => {
    Alert.alert(
      `Archive ${land.name}?`,
      "Archived lands are hidden from requests. You can create a new one at any time.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Archive",
          style: "destructive",
          onPress: async () => {
            try {
              await archiveLand(land.id);
              showToast(`${land.name} archived`, "success");
              void load();
            } catch (err: any) {
              showToast(err?.message ?? "Could not archive the land", "error");
            }
          },
        },
      ],
    );
  };

  const unitFor = (land: Land): AreaUnit => {
    const candidate = land.displayUnit as AreaUnit;
    return ["acre", "decimal", "bigha", "hectare"].includes(candidate)
      ? candidate
      : "acre";
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: insets.top + 12,
          paddingBottom: 36,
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
            <Text style={[styles.title, { color: colors.text }]}>My lands</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Reuse a plot for matching and booking requests.
            </Text>
          </View>
        </View>

        {!ready ? (
          <View style={styles.list}>
            <Skeleton height={92} radius={16} />
            <Skeleton height={92} radius={16} />
          </View>
        ) : !configured || !isSignedIn ? (
          <View
            style={[
              styles.notice,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.noticeIcon,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <MaterialCommunityIcons
                name="account-lock-outline"
                size={24}
                color={colors.primary}
              />
            </View>
            <Text style={[styles.noticeTitle, { color: colors.text }]}>
              Sign in to save lands
            </Text>
            <Text style={[styles.noticeBody, { color: colors.textMuted }]}>
              {configured
                ? "Your lands are private to your account. Sign in or create an account to continue."
                : "Supabase is not configured. Add the keys to .env, then restart the bundler."}
            </Text>
            {configured ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/auth")}
                style={({ pressed }) => [
                  styles.primaryButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="login"
                  size={18}
                  color={colors.onPrimary}
                />
                <Text
                  style={[styles.primaryButtonText, { color: colors.onPrimary }]}
                >
                  Sign in
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            <View
              style={[
                styles.hintCard,
                { backgroundColor: colors.primarySoft, borderColor: colors.border },
              ]}
            >
              <MaterialCommunityIcons
                name="crosshairs-gps"
                size={18}
                color={colors.primary}
              />
              <Text style={[styles.hintText, { color: colors.text }]}>
                To add a land, open Find, move the crosshair to your plot and
                tap the save button at the top of the map.
              </Text>
            </View>

            {loading ? (
              <View style={styles.list}>
                <Skeleton height={92} radius={16} />
                <Skeleton height={92} radius={16} />
              </View>
            ) : error ? (
              <View
                style={[
                  styles.notice,
                  { backgroundColor: colors.surface, borderColor: colors.danger },
                ]}
              >
                <Text style={[styles.noticeTitle, { color: colors.danger }]}>
                  Could not load lands
                </Text>
                <Text style={[styles.noticeBody, { color: colors.textMuted }]}>
                  {error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void load()}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.primaryButtonText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Try again
                  </Text>
                </Pressable>
              </View>
            ) : lands.length === 0 ? (
              <View
                style={[
                  styles.notice,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View
                  style={[
                    styles.noticeIcon,
                    { backgroundColor: colors.chip },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="map-marker-plus-outline"
                    size={24}
                    color={colors.textMuted}
                  />
                </View>
                <Text style={[styles.noticeTitle, { color: colors.text }]}>
                  No saved lands yet
                </Text>
                <Text style={[styles.noticeBody, { color: colors.textMuted }]}>
                  Move the Find map to your plot and save it. The land will then
                  fill the location and area for you.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/map")}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    {
                      backgroundColor: colors.primary,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="map-search-outline"
                    size={18}
                    color={colors.onPrimary}
                  />
                  <Text
                    style={[
                      styles.primaryButtonText,
                      { color: colors.onPrimary },
                    ]}
                  >
                    Open the map
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.list}>
                {lands.map((land) => (
                  <View
                    key={land.id}
                    style={[
                      styles.landCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.landHeader}>
                      <View
                        style={[
                          styles.landIcon,
                          {
                            backgroundColor: withAlpha(
                              colors.primary,
                              isDark ? 0.22 : 0.14,
                            ),
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name="land-plots-marker"
                          size={20}
                          color={colors.primary}
                        />
                      </View>
                      <View style={styles.landTitleWrap}>
                        <Text
                          style={[styles.landName, { color: colors.text }]}
                          numberOfLines={1}
                        >
                          {land.name}
                        </Text>
                        <Text
                          style={[styles.landMeta, { color: colors.textMuted }]}
                        >
                          {formatArea(land.areaAcres, unitFor(land))} ·{" "}
                          {land.lat.toFixed(4)}, {land.lng.toFixed(4)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.actionsRow}>
                      <ActionButton
                        icon="map-search-outline"
                        label="Use on map"
                        onPress={() =>
                          router.push({
                            pathname: "/map",
                            params: { land: land.id },
                          })
                        }
                        colors={colors}
                      />
                      <ActionButton
                        icon="pencil-outline"
                        label="Edit"
                        onPress={() => setEditing(land)}
                        colors={colors}
                      />
                      <ActionButton
                        icon="archive-outline"
                        label="Archive"
                        onPress={() => archive(land)}
                        colors={colors}
                        danger
                      />
                    </View>
                  </View>
                ))}
              </View>
            )}

            <Text style={[styles.footnote, { color: colors.textMuted }]}>
              Signed in as {user?.email}. Lands are private to your account.
            </Text>
          </>
        )}
      </ScrollView>

      <LandFormModal
        visible={!!editing}
        initial={editing}
        onClose={() => setEditing(null)}
        onSaved={() => void load()}
      />
    </View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  colors,
  danger = false,
}: {
  icon: any;
  label: string;
  onPress: () => void;
  colors: { text: string; chip: string; danger: string; border: string };
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        {
          backgroundColor: pressed ? colors.chip : "transparent",
          borderColor: colors.border,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={15}
        color={danger ? colors.danger : colors.text}
      />
      <Text
        style={[
          styles.actionText,
          { color: danger ? colors.danger : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
  hintCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  hintText: { flex: 1, fontSize: 12.5, lineHeight: 18, fontWeight: "600" },
  list: { gap: 12 },
  landCard: { borderWidth: 1, borderRadius: 16, padding: 14 },
  landHeader: { flexDirection: "row", alignItems: "center", gap: 11 },
  landIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  landTitleWrap: { flex: 1 },
  landName: { fontSize: 15.5, fontWeight: "800" },
  landMeta: { fontSize: 12, marginTop: 2 },
  actionsRow: { flexDirection: "row", gap: 6, marginTop: 12 },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  actionText: { fontSize: 11.5, fontWeight: "700" },
  notice: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    marginTop: 6,
  },
  noticeIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  noticeTitle: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  noticeBody: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 6,
  },
  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 14,
  },
  primaryButtonText: { fontSize: 13.5, fontWeight: "800" },
  footnote: { fontSize: 11, lineHeight: 16, marginTop: 18, textAlign: "center" },
});
