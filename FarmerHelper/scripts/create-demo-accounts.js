#!/usr/bin/env node

/**
 * Creates the two demo accounts used by the booking prototype and links one
 * provider row to the provider account.
 *
 *   farmer.demo@farmhelper.test   -> role farmer
 *   provider.demo@farmhelper.test -> role provider_owner, owns DEMO_PROVIDER_ID
 *
 * Requires the SERVICE ROLE key (it creates auth users and updates ownership).
 * Idempotent: running it again resets the demo passwords.
 *
 * Usage:
 *   node scripts/create-demo-accounts.js
 *   DEMO_PROVIDER_ID=Provider_7 node scripts/create-demo-accounts.js
 *
 * These are DEMO credentials for a local prototype. They are never used in
 * production and are printed once at the end for the person running the script.
 */

const fs = require("fs");
const path = require("path");

const root = process.cwd();

function loadEnv() {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const env = { ...process.env, ...loadEnv() };
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "❌ .env is missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
  );
  process.exit(1);
}

let createClient;
try {
  ({ createClient } = require("@supabase/supabase-js"));
} catch {
  console.error("❌ @supabase/supabase-js not installed. Run: npm install");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const FARMER = {
  email: env.DEMO_FARMER_EMAIL || "farmer.demo@farmhelper.test",
  password: env.DEMO_FARMER_PASSWORD || "FarmDemo123!",
  name: env.DEMO_FARMER_NAME || "Demo Farmer",
  phone: env.DEMO_FARMER_PHONE || "01700000001",
  roles: ["farmer"],
};

const PROVIDER = {
  email: env.DEMO_PROVIDER_EMAIL || "provider.demo@farmhelper.test",
  password: env.DEMO_PROVIDER_PASSWORD || "FarmDemo123!",
  name: env.DEMO_PROVIDER_NAME || "Demo Provider (Karim)",
  phone: env.DEMO_PROVIDER_PHONE || "01700000002",
  roles: ["farmer", "provider_owner"],
};

const PROVIDER_ID = env.DEMO_PROVIDER_ID || "Provider_0";

async function findUserByEmail(email) {
  let page = 1;
  // Small demo project: 5 pages of 100 is plenty.
  while (page <= 5) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 100,
    });
    if (error) throw error;
    const match = (data?.users ?? []).find(
      (user) => user.email?.toLowerCase() === email.toLowerCase(),
    );
    if (match) return match;
    if (!data?.users?.length || data.users.length < 100) return null;
    page += 1;
  }
  return null;
}

async function ensureUser(spec) {
  const existing = await findUserByEmail(spec.email);

  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, {
      password: spec.password,
      email_confirm: true,
      user_metadata: { name: spec.name, phone: spec.phone },
    });
    if (error) throw error;
    return { id: existing.id, created: false };
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: spec.email,
    password: spec.password,
    email_confirm: true,
    user_metadata: { name: spec.name, phone: spec.phone },
  });
  if (error) throw error;
  return { id: data.user.id, created: true };
}

async function ensureProfile(userId, spec) {
  const { error } = await admin.from("user_profiles").upsert(
    {
      id: userId,
      name: spec.name,
      phone: spec.phone,
      roles: spec.roles,
    },
    { onConflict: "id" },
  );
  if (error) {
    if (/relation .*user_profiles.* does not exist/i.test(error.message)) {
      throw new Error(
        "user_profiles table is missing. Run supabase/migrations/20261207000400_user_profiles.sql first.",
      );
    }
    throw error;
  }
}

async function main() {
  console.log(`Using Supabase project: ${url}`);

  const farmer = await ensureUser(FARMER);
  await ensureProfile(farmer.id, FARMER);
  console.log(`✅ farmer account ${farmer.created ? "created" : "updated"}`);

  const provider = await ensureUser(PROVIDER);
  await ensureProfile(provider.id, PROVIDER);
  console.log(`✅ provider account ${provider.created ? "created" : "updated"}`);

  const { data: providerRow, error: providerError } = await admin
    .from("providers")
    .select("id, name, owner_id")
    .eq("id", PROVIDER_ID)
    .maybeSingle();

  if (providerError) throw providerError;
  if (!providerRow) {
    throw new Error(
      `Provider ${PROVIDER_ID} does not exist. Run \`npm run seed-supabase\` first, or set DEMO_PROVIDER_ID.`,
    );
  }

  const { error: linkError } = await admin
    .from("providers")
    .update({ owner_id: provider.id })
    .eq("id", PROVIDER_ID);
  if (linkError) throw linkError;

  console.log(`✅ linked ${PROVIDER_ID} (${providerRow.name}) -> provider account`);

  console.log("\nDemo credentials (prototype only, do not reuse):");
  console.log(`  Farmer   : ${FARMER.email} / ${FARMER.password}`);
  console.log(`  Provider : ${PROVIDER.email} / ${PROVIDER.password}`);
  console.log(`  Provider row: ${PROVIDER_ID}`);
  console.log(
    "\nNext: open the app -> Sign in as the farmer -> save a land -> match -> request booking.",
  );
  console.log("Then sign out and sign in as the provider to accept it.");
}

main().catch((error) => {
  console.error("\n❌", error.message);
  process.exitCode = 1;
});
