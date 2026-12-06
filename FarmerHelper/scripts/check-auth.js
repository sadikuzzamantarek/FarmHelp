#!/usr/bin/env node

/**
 * Verifies the prototype auth + booking plumbing against the configured
 * Supabase project, without opening the app.
 *
 * What it checks:
 *   1. .env has the URL + anon key
 *   2. /auth/v1/settings reports whether email auth is enabled and whether
 *      email confirmation is required (a common demo blocker)
 *   3. the new tables exist and are reachable with the anon key
 *   4. optional: signs in with a real account and reads its profile + provider
 *      link (proves the auth flow and RLS work)
 *
 * Usage:
 *   node scripts/check-auth.js
 *   node scripts/check-auth.js --email farmer.demo@farmhelper.test --password 'FarmDemo123!'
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
const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const email = arg("email");
const password = arg("password");

const ok = (message) => console.log(`✅ ${message}`);
const warn = (message) => console.log(`⚠️  ${message}`);
const fail = (message) => {
  console.log(`❌ ${message}`);
  process.exitCode = 1;
};

async function getJson(pathname, headers = {}) {
  try {
    const response = await fetch(`${url}${pathname}`, {
      headers: { apikey: anonKey, ...headers },
    });
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: response.status, ok: response.ok, body };
  } catch (error) {
    return {
      transportError: true,
      status: 0,
      ok: false,
      body: { message: error.message },
    };
  }
}

function unreachable(result) {
  const host = String(url).replace(/^https?:\/\//, "").split("/")[0];
  return (
    result.transportError === true ||
    /fetch failed|ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(
      String(result.body?.message ?? ""),
    )
  ) && `Cannot reach ${host}. Check the project is active and .env has the right URL.`;
}

async function checkTable(table, columns = "id") {
  const result = await getJson(
    `/rest/v1/${table}?select=${columns}&limit=1`,
  );
  if (result.ok) {
    ok(`table ${table} reachable`);
    return true;
  }
  const message = result.body?.message ?? result.body?.hint ?? "";
  if (/does not exist|schema cache/i.test(String(message))) {
    fail(`table ${table} is missing (run the migrations)`);
  } else {
    fail(`table ${table} query failed: ${message || result.status}`);
  }
  return false;
}

async function main() {
  if (!url || !anonKey) {
    fail(
      ".env is missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY",
    );
    console.log(
      "\nCopy .env.example to .env, fill the project URL + anon key, then rerun.",
    );
    return;
  }

  console.log(`Project: ${url}\n`);

  // 1. Auth settings
  let reachable = true;
  try {
    const settings = await getJson("/auth/v1/settings");
    if (!settings.ok) {
      const message = unreachable(settings);
      fail(message ?? `auth settings request failed (${settings.status})`);
      if (message) {
        reachable = false;
      }
    } else {
      const body = settings.body ?? {};
      const emailEnabled = body.external?.email === true;
      if (emailEnabled) ok("email auth provider is enabled");
      else fail("email auth provider is disabled (Auth -> Providers -> Email)");

      if (body.mailer_autoconfirm === true) {
        ok("email confirmation is disabled (good for the demo)");
      } else {
        warn(
          "email confirmation is ON — new sign-ups must confirm by email, or disable it in Auth settings (demo only)",
        );
      }
      if (body.disable_signup === true) {
        warn("sign-ups are disabled in the project settings");
      }
      if (body.external?.phone === true) {
        console.log("ℹ️  phone auth is enabled, but the app prototype uses email");
      } else {
        console.log("ℹ️  phone OTP is not enabled (expected; deferred)");
      }
    }
  } catch (error) {
    fail(`could not reach the auth endpoint: ${error.message}`);
    reachable = false;
  }

  if (!reachable) {
    console.log(
      "\nFix the project URL in .env (create/reactivate a Supabase project), then rerun.",
    );
    return;
  }

  console.log("");
  const providersOk = await checkTable("providers", "id,name,lat,lng");
  await checkTable("provider_services", "provider_id,service_type");

  if (!providersOk) {
    console.log(
      "\nFix the connection/migrations first; the signed-in checks are skipped.",
    );
    return;
  }

  console.log("");

  // 2. Optional real sign-in test
  if (!email || !password) {
    console.log(
      "ℹ️  Skipping the sign-in test. Add --email <demo> --password <demo> to prove the auth flow.",
    );
    return;
  }

  let createClient;
  try {
    ({ createClient } = require("@supabase/supabase-js"));
  } catch {
    fail("@supabase/supabase-js is not installed. Run: npm install");
    return;
  }

  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: signIn, error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) {
    fail(`sign-in failed: ${signInError.message}`);
    return;
  }
  ok(`signed in as ${signIn.user.email} (${signIn.user.id})`);

  for (const [table, columns] of [
    ["user_profiles", "id,name,roles"],
    ["lands", "id,name,area_acres"],
    ["bookings", "id,status,provider_id"],
  ]) {
    const { error } = await client.from(table).select(columns).limit(1);
    if (error) {
      fail(
        `${table} query failed: ${error.message} ` +
          "(did you run supabase/migrations/20261207000400–00600?)",
      );
    } else {
      ok(`table ${table} reachable for a signed-in user`);
    }
  }

  const { data: profile, error: profileError } = await client
    .from("user_profiles")
    .select("id, name, phone, roles")
    .eq("id", signIn.user.id)
    .maybeSingle();

  if (profileError) {
    fail(`profile read failed: ${profileError.message}`);
  } else if (!profile) {
    warn(
      "no user_profiles row — run the user_profiles migration and create the account again",
    );
  } else {
    ok(`profile row: ${profile.name} · roles=${(profile.roles || []).join(",")}`);
  }

  const { data: provider, error: providerError } = await client
    .from("providers")
    .select("id, name, owner_id")
    .eq("owner_id", signIn.user.id)
    .maybeSingle();

  if (providerError) {
    fail(`provider link read failed: ${providerError.message}`);
  } else if (provider) {
    ok(`owns provider ${provider.id} (${provider.name})`);
  } else {
    console.log("ℹ️  this account does not own a provider (expected for a farmer)");
  }

  // 3. RLS smoke test: the farmer must not see another account's lands.
  const { data: lands, error: landsError } = await client
    .from("lands")
    .select("id, name, owner_id")
    .limit(5);
  if (landsError) {
    fail(`lands read failed: ${landsError.message}`);
  } else {
    const foreign = (lands ?? []).filter(
      (land) => land.owner_id !== signIn.user.id,
    );
    if (foreign.length) {
      fail("RLS LEAK: lands from another account are visible");
    } else {
      ok(`lands visible to this account: ${lands?.length ?? 0} (owner-only RLS)`);
    }
  }

  await client.auth.signOut();
  console.log("\nAuth flow check complete.");
}

main().catch((error) => {
  console.error("\n❌", error.message);
  process.exitCode = 1;
});
