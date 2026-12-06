import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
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
  cancelBooking,
  fetchBookingContact,
  listMyBookings,
  type Booking,
} from "@/services/bookings";
import {
  canFarmerCancel,
  effectiveStatus,
  statusLabel,
  statusTone,
} from "@/utils/bookingStatus";

type Contact = { providerName: string; providerPhone: string | null };

const serviceLabel = (booking: Booking) => {
  const seed = booking.seedType ? ` · ${booking.seedType}` : "";
  return `${booking.serviceType}${seed}`;
};

const quantityLabel = (booking: Booking) =>
  booking.serviceType === "seed"
    ? `${Number(booking.quantity.toFixed(1))} kg`
    : `${Number(booking.quantity.toFixed(1))} acres`;

const whenLabel = (iso: string) => {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return "";
  return new Date(parsed).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function BookingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isSignedIn, ready, configured, displayName, user } = useAuth();
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Record<string, Contact>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSignedIn) {
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await listMyBookings(user?.id);
      setBookings(rows);

      const accepted = rows.filter(
        (row) => effectiveStatus(row.status, row.expiresAt) === "Accepted",
      );
      const entries = await Promise.all(
        accepted.map(async (row) => {
          try {
            const contact = await fetchBookingContact(row.id);
            return [row.id, contact] as const;
          } catch {
            return [row.id, null] as const;
          }
        }),
      );
      const next: Record<string, Contact> = {};
      for (const [id, contact] of entries) {
        if (contact) next[id] = contact;
      }
      setContacts(next);
    } catch (err: any) {
      setError(err?.message ?? "Could not load your bookings");
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, user?.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const cancel = (booking: Booking) => {
    setBusyId(booking.id);
    cancelBooking(booking.id)
      .then(() => {
        showToast("Request cancelled", "success");
        void load();
      })
      .catch((err: any) =>
        showToast(err?.message ?? "Could not cancel the request", "error"),
      )
      .finally(() => setBusyId(null));
  };

  const call = (phone: string | null) => {
    if (!phone) {
      showToast("The provider has not shared a phone number.", "info");
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() =>
      showToast("Could not open the phone app", "error"),
    );
  };

  const summary = useMemo(() => {
    if (!bookings.length) return null;
    const pending = bookings.filter(
      (b) => effectiveStatus(b.status, b.expiresAt) === "Requested",
    ).length;
    const accepted = bookings.filter(
      (b) => effectiveStatus(b.status, b.expiresAt) === "Accepted",
    ).length;
    return { pending, accepted };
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
              My bookings
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {summary
                ? `${summary.pending} waiting · ${summary.accepted} accepted`
                : "Requests you send to providers."}
            </Text>
          </View>
        </View>

        {!ready || loading ? (
          <View style={styles.list}>
            <Skeleton height={110} radius={16} />
            <Skeleton height={110} radius={16} />
          </View>
        ) : !configured || !isSignedIn ? (
          <Notice
            icon="account-lock-outline"
            title="Sign in to send requests"
            body={
              configured
                ? "Booking requests are tied to your account so the provider knows who is asking."
                : "Supabase is not configured. Add the keys to .env, then restart the bundler."
            }
            actionLabel="Sign in"
            onAction={() => router.push("/auth")}
            colors={colors}
          />
        ) : error ? (
          <Notice
            icon="cloud-alert-outline"
            title="Could not load bookings"
            body={error}
            actionLabel="Try again"
            onAction={() => void load()}
            colors={colors}
          />
        ) : bookings.length === 0 ? (
          <Notice
            icon="calendar-blank-outline"
            title="No requests yet"
            body="Find a provider on the map, open the provider card and tap Request booking."
            actionLabel="Find a provider"
            onAction={() => router.push("/map")}
            colors={colors}
          />
        ) : (
          <View style={styles.list}>
            {bookings.map((booking) => {
              const status = effectiveStatus(booking.status, booking.expiresAt);
              const tone = statusTone(status);
              const toneColor =
                tone === "ok"
                  ? colors.primary
                  : tone === "error"
                    ? colors.danger
                    : colors.accent;
              const contact = contacts[booking.id];
              const canCancel = canFarmerCancel(status);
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
                    <View style={styles.cardTitleWrap}>
                      <Text
                        style={[styles.providerName, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {booking.providerName}
                      </Text>
                      <Text
                        style={[styles.meta, { color: colors.textMuted }]}
                        numberOfLines={1}
                      >
                        {serviceLabel(booking)} · {quantityLabel(booking)}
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
                      text={whenLabel(booking.createdAt)}
                      colors={colors}
                    />
                  </View>

                  {booking.note ? (
                    <Text style={[styles.note, { color: colors.textMuted }]}>
                      “{booking.note}”
                    </Text>
                  ) : null}

                  {status === "Accepted" ? (
                    <View
                      style={[
                        styles.contactBox,
                        { backgroundColor: colors.primarySoft },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="phone-outline"
                        size={16}
                        color={colors.primary}
                      />
                      <Text style={[styles.contactText, { color: colors.text }]}>
                        {contact?.providerPhone ?? "Phone not shared"}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Call provider"
                        onPress={() => call(contact?.providerPhone ?? null)}
                        style={[
                          styles.callButton,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Text
                          style={[
                            styles.callText,
                            { color: colors.onPrimary },
                          ]}
                        >
                          Call
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {canCancel ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busyId === booking.id}
                      onPress={() => cancel(booking)}
                      style={[
                        styles.cancelButton,
                        { borderColor: colors.border },
                      ]}
                    >
                      {busyId === booking.id ? (
                        <ActivityIndicator
                          size="small"
                          color={colors.textMuted}
                        />
                      ) : (
                        <MaterialCommunityIcons
                          name="close-circle-outline"
                          size={15}
                          color={colors.danger}
                        />
                      )}
                      <Text
                        style={[styles.cancelText, { color: colors.danger }]}
                      >
                        Cancel request
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}

            <Text style={[styles.footnote, { color: colors.textMuted }]}>
              Signed in as {displayName}. Requests expire automatically after 24
              hours.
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
          {
            backgroundColor: colors.primary,
            opacity: pressed ? 0.86 : 1,
          },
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
  list: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardTitleWrap: { flex: 1 },
  providerName: { fontSize: 15.5, fontWeight: "800" },
  meta: { fontSize: 12, marginTop: 2, textTransform: "capitalize" },
  statusChip: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  statusText: { fontSize: 10.5, fontWeight: "800" },
  factRow: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10 },
  fact: { flexDirection: "row", alignItems: "center", gap: 4 },
  factText: { fontSize: 11.5, fontWeight: "600" },
  note: { fontSize: 12.5, lineHeight: 18, marginTop: 8, fontStyle: "italic" },
  contactBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
  },
  contactText: { flex: 1, fontSize: 13, fontWeight: "700" },
  callButton: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  callText: { fontSize: 11.5, fontWeight: "800" },
  cancelButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    marginTop: 10,
  },
  cancelText: { fontSize: 12, fontWeight: "800" },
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
