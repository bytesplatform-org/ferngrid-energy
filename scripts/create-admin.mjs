#!/usr/bin/env node
/**
 * Creates (or updates) an admin for /admin.
 *
 *   node scripts/create-admin.mjs you@example.com [--plan platinum|gold]
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.
 * Creates the Supabase Auth user (email confirmed) with a random password,
 * prints the password once, and adds the user to public.admins with the plan.
 * For an existing user it only sets the plan (and leaves the password alone);
 * pass --reset-password to issue a new one.
 *
 * Sign-ups are off for the project, so this is the only way to add an admin.
 * Never commit the service role key.
 */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

function loadEnv() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(join(process.cwd(), ".env.local"), "utf8").split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && !env[m[1]]) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // no .env.local: rely on the environment
  }
  return env;
}

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
const planArg = args.includes("--plan") ? args[args.indexOf("--plan") + 1] : "platinum";
const resetPassword = args.includes("--reset-password");

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: node scripts/create-admin.mjs you@example.com [--plan platinum|gold] [--reset-password]");
  process.exit(1);
}
if (planArg !== "platinum" && planArg !== "gold") {
  console.error('--plan must be "platinum" or "gold".');
  process.exit(1);
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}

const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };

async function api(path, init = {}) {
  const res = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...init.headers } });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = new Error(body?.msg || body?.message || body?.error_description || `${res.status} ${res.statusText}`);
    err.status = res.status;
    err.code = body?.error_code || body?.code;
    throw err;
  }
  return body;
}

async function findUser() {
  for (let page = 1; page <= 50; page++) {
    const body = await api(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const users = body?.users ?? [];
    const hit = users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return hit;
    if (users.length < 200) return null;
  }
  return null;
}

const password = randomBytes(18).toString("base64url");
let user = await findUser();
let created = false;

if (!user) {
  user = await api("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({ email, password, email_confirm: true }) });
  created = true;
} else if (resetPassword) {
  await api(`/auth/v1/admin/users/${user.id}`, { method: "PUT", body: JSON.stringify({ password }) });
}

await api("/rest/v1/admins?on_conflict=user_id", {
  method: "POST",
  headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
  body: JSON.stringify({ user_id: user.id, email, plan: planArg }),
});

console.log(`\n${created ? "Created" : "Updated"} admin ${email} (${planArg}).`);
if (created || resetPassword) {
  console.log(`Password: ${password}`);
  console.log("Shown once: keep it in a password manager. Sign in at /admin-login.\n");
} else {
  console.log("Password unchanged (add --reset-password for a new one).\n");
}
