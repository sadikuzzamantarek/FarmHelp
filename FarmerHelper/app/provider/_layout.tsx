import { Stack } from "expo-router";

/**
 * Provider workspace (R0.3a).
 *
 * Routes:
 *   /provider          inbox (existing screen)
 *   /provider/become   one-screen profile + offer + publish
 *   /provider/profile  edit the published profile
 *   /provider/offers   offers + availability
 */
export default function ProviderLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
