import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Skeleton } from "@/components/skeleton";
import { withAlpha } from "@/constants/app-theme";
import { useAppTheme } from "@/contexts/app-theme";
import { useAuth } from "@/contexts/auth";
import { useToast } from "@/contexts/toast";
import {
  listProviderBookings,
  respondToBooking,
  type Booking,
} from "@/services/bookings";
import {
  canProviderRespond,
  effectiveStatus,
  statusLabel,
  statusTone,
} from "@/utils/bookingStatus";

const serviceText = (booking: Booking) =>
  `${booking.serviceType}${booking.seedType ? ` · ${booking.seedType}` : ""}`;

const quantityText = (booking: Booking) =>
  `${Number(booking.quantity.toFixed(1))} ${
    booking.serviceType === "seed" ? "kg" : "acres"
  }`;

const timeText = (iso: string) => {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return "";
  return new Date(parsed).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function ProviderInboxScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const {
    ready,
    configured,
    isSignedIn,
    providerLink,
    displayName,
  } = useAuth();
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!providerLink) {
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await listProviderBookings(providerLink.id);
      setBookings(rows);
    } catch (err: any) {
      setError(err?.message ?? "Could not load the provider inbox");
    } finally {
      setLoading(false);
    }
  }, [providerLink]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const respond = (booking: Booking, status: "Accepted" | "Declined") => {
    setBusyId(booking.id);
    respondToBooking(booking.id, status)
      .then(() => {
        showToast(
          status === "Accepted" ? "Booking accepted" : "Booking declined",
          status === "Accepted" ? "success" : "info",
        );
        void load();
      })
      .catch((err: any) =>
        showToast(err?.message ?? "Could not update the booking", "error"),
      )
      .finally(() => setBusyId(null));
  };

  const sorted = useMemo(() => {
    const pending = bookings.filter(
      (b) => effectiveStatus(b.status, b.expiresAt) === "Requested",
    );
    const rest = bookings.filter(
      (b) => effectiveStatus(b.status, b.expiresAt) !== "Requested",
    );
    return [...pending, ...rest];
  }, [bookings]);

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
            <Text style={[styles.title, { color: colors.text }]}>
              Provider inbox
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {providerLink
                ? `${providerLink.name} · accept or decline requests`
                : "Incoming booking requests."}
            </Text>
          </View>
        </View>

        {providerLink ? (
          <View style={styles.workspaceRow}>
            <WorkspaceChip
              icon="inbox-outline"
              label="Inbox"
              active
              onPress={() => void load()}
              colors={colors}
            />
            <WorkspaceChip
              icon="tag-outline"
              label="Offers"
              onPress={() => router.push("/provider/offers")}
              colors={colors}
            />
            <WorkspaceChip
              icon="account-edit-outline"
              label="Profile"
              onPress={() => router.push("/provider/profile")}
              colors={colors}
            />
          </View>
        ) : null}

        {providerLink && providerLink.published === false ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Finish provider setup"
            onPress={() => router.push("/provider/become")}
            style={({ pressed }) => [
              styles.draftCard,
              {
                backgroundColor: colors.accentSoft,
                borderColor: withAlpha(colors.accent, 0.4),
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="eye-off-outline"
              size={20}
              color={colors.accent}
            />
            <View style={styles.draftText}>
              <Text style={[styles.draftTitle, { color: colors.text }]}>
                Draft — not visible to farmers
              </Text>
              <Text style={[styles.draftBody, { color: colors.textMuted }]}>
                Finish the profile and publish to appear in matches.
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={colors.textMuted}
            />
          </Pressable>
        ) : null}

        {!ready || (loading && providerLink) ? (
          <View style={styles.list}>
            <Skeleton height={120} radius={16} />
            <Skeleton height={120} radius={16} />
          </View>
        ) : !configured || !isSignedIn ? (
          <Notice
            icon="account-lock-outline"
            title="Sign in as a provider"
            body={
              configured
                ? "Provider requests are visible only to the account that owns the provider record."
                : "Supabase is not configured. Add the keys to .env, then restart the bundler."
            }
            actionLabel={configured ? "Sign in" : "Close"}
            onAction={() => (configured ? router.push("/auth") : router.back())}
            colors={colors}
          />
        ) : !providerLink ? (
          <Notice
            icon="storefront-plus-outline"
            title="Become a provider"
            body="Create a provider profile, publish one offer, and this inbox starts receiving farmer requests."
            actionLabel="Become a provider"
            onAction={() => router.push("/provider/become")}
            colors={colors}
          />
        ) : error ? (
          <Notice
            icon="cloud-alert-outline"
            title="Could not load the inbox"
            body={error}
            actionLabel="Try again"
            onAction={() => void load()}
            colors={colors}
          />
        ) : sorted.length === 0 ? (
          <Notice
            icon="calendar-blank-outline"
            title="No requests yet"
            body="When a farmer requests this provider, the request appears here with the quantity and price snapshot."
            actionLabel="Back"
            onAction={() => router.back()}
            colors={colors}
          />
        ) : (
          <View style={styles.list}>
            {sorted.map((booking) => {
              const status = effectiveStatus(booking.status, booking.expiresAt);
              const tone = statusTone(status);
              const toneColor =
                tone === "ok"
                  ? colors.primary
                  : tone === "error"
                    ? colors.danger
                    : colors.accent;
              const actionable = canProviderRespond(status);
              return (
                <View
                  key={booking.id}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.avatar,
                        {
                          backgroundColor: withAlpha(
                            colors.primary,
                            isDark ? 0.22 : 0.14,
                          ),
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="account-outline"
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                    <View style={styles.cardTitleWrap}>
                      <Text
                        style={[styles.farmerName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {booking.farmerName ?? "Farmer"}
                      </Text>
                      <Text
                        style={[styles.meta, { color: colors.textMuted }]}
                        numberOfLines={1}
                      >
                        {serviceText(booking)} · {quantityText(booking)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusChip,
                        {
                          backgroundColor: withAlpha(
                            toneColor,
                            isDark ? 0.22 : 0.14,
                          ),
                        },
                      ]}
                    >
                      <Text style={[styles.statusText, { color: toneColor }]}>
                        {statusLabel(status)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.factRow}>
                    <Fact
                      icon="cash"
                      text={
                        booking.totalCostTk != null
                          ? `${Math.round(booking.totalCostTk)} Tk`
                          : "—"
                      }
                      colors={colors}
                    />
                    <Fact
                      icon="map-marker-distance"
                      text={
                        booking.distanceKm != null
                          ? `${booking.distanceKm.toFixed(1)} km`
                          : "—"
                      }
                      colors={colors}
                    />
                    <Fact
                      icon="clock-outline"
                      text={timeText(booking.createdAt)}
                      colors={colors}
                    />
                  </View>

                  {booking.note ? (
                    <Text style={[styles.note, { color: colors.textMuted }]}>
                      “{booking.note}”
                    </Text>
                  ) : null}

                  {actionable ? (
                    <View style={styles.actions}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={busyId === booking.id}
                        onPress={() => respond(booking, "Accepted")}
                        style={[
                          styles.acceptButton,
                          {
                            backgroundColor: colors.primary,
                            opacity: busyId === booking.id ? 0.6 : 1,
                          },
                        ]}
                      >
                        {busyId === booking.id ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.onPrimary}
                          />
                        ) : (
                          <MaterialCommunityIcons
                            name="check"
                            size={16}
                            color={colors.onPrimary}
                          />
                        )}
                        <Text
                          style={[
                            styles.acceptText,
                            { color: colors.onPrimary },
                          ]}
                        >
                          Accept
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={busyId === booking.id}
                        onPress={() => respond(booking, "Declined")}
                        style={[styles.declineButton, { borderColor: colors.border }]}
                      >
                        <MaterialCommunityIcons
                          name="close"
                          size={16}
                          color={colors.danger}
                        />
                        <Text
                          style={[styles.declineText, { color: colors.danger }]}
                        >
                          Decline
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })}

            <Text style={[styles.footnote, { color: colors.textMuted }]}>
              Signed in as {displayName}. Demo data: these bookings are not real
              jobs.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Fact({
  icon,
  text,
  colors,
}: {
  icon: any;
  text: string;
  colors: { textMuted: string };
}) {
  return (
    <View style={styles.fact}>
      <MaterialCommunityIcons name={icon} size={13} color={colors.textMuted} />
      <Text style={[styles.factText, { color: colors.textMuted }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

function WorkspaceChip({
  icon,
  label,
  active = false,
  onPress,
  colors,
}: {
  icon: any;
  label: string;
  active?: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>["colors"];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.workspaceChip,
        {
          backgroundColor: active ? colors.primary : colors.surface,
          borderColor: active ? colors.primary : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={15}
        color={active ? colors.onPrimary : colors.text}
      />
      <Text
        style={[
          styles.workspaceChipText,
          { color: active ? colors.onPrimary : colors.text },
        ]}
      >
        {label}
      </Text>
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
  colors: {
    text: string;
    textMuted: string;
    primary: string;
    onPrimary: string;
    surface: string;
    border: string;
    chip: string;
  };
}) {
  return (
    <View
      style={[
        styles.notice,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={[styles.noticeIcon, { backgroundColor: colors.chip }]}>
        <MaterialCommunityIcons name={icon} size={24} color={colors.textMuted} />
      </View>
      <Text style={[styles.noticeTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.noticeBody, { color: colors.textMuted }]}>{body}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onAction}
        style={({ pressed }) => [
          styles.primaryButton,
          { backgroundColor: colors.primary, opacity: pressed ? 0.86 : 1 },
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
  workspaceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  workspaceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  workspaceChipText: { fontSize: 11.5, fontWeight: "800" },
  draftCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  draftText: { flex: 1 },
  draftTitle: { fontSize: 13, fontWeight: "800" },
  draftBody: { fontSize: 11.5, lineHeight: 16, marginTop: 2 },
  list: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitleWrap: { flex: 1 },
  farmerName: { fontSize: 15.5, fontWeight: "800" },
  meta: { fontSize: 12, marginTop: 2, textTransform: "capitalize" },
  statusChip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontSize: 10.5, fontWeight: "800" },
  factRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 },
  fact: { flexDirection: "row", alignItems: "center", gap: 4 },
  factText: { fontSize: 11.5, fontWeight: "600" },
  note: { fontSize: 12.5, lineHeight: 18, marginTop: 8, fontStyle: "italic" },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  acceptButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 10,
    paddingVertical: 10,
  },
  acceptText: { fontSize: 12.5, fontWeight: "800" },
  declineButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
  },
  declineText: { fontSize: 12.5, fontWeight: "800" },
  footnote: { fontSize: 11, lineHeight: 16, marginTop: 6, textAlign: "center" },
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
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  primaryButtonText: { fontSize: 13.5, fontWeight: "800" },
});
