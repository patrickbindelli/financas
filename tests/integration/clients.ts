import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Users created by supabase/seed.sql. */
export const seedUsers = {
  partnerA: { email: "ana@financas.test", password: "senha-de-teste" },
  partnerB: { email: "bruno@financas.test", password: "senha-de-teste" },
  stranger: { email: "estranho@financas.test", password: "senha-de-teste" },
} as const;

/** The seed Partners' user ids, as Earners. */
export const partnerIds = {
  partnerA: "00000000-0000-4000-8000-00000000000a",
  partnerB: "00000000-0000-4000-8000-00000000000b",
} as const;

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; see .env.example`);
  return value;
}

/** A client with no session: what an unauthenticated visitor can do. */
export function anonymousClient(): SupabaseClient {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** A client signed in as one of the seed users. */
export async function signedInClient(
  user: keyof typeof seedUsers,
): Promise<SupabaseClient> {
  const client = anonymousClient();
  const { error } = await client.auth.signInWithPassword(seedUsers[user]);
  if (error) throw new Error(`sign-in as ${user} failed: ${error.message}`);
  return client;
}

/**
 * Service-role client, which bypasses Row Level Security. For test setup and
 * cleanup only, never to check behaviour.
 *
 * A database guard that depends on today (such as the Plan's editable window)
 * skips that one check for the service role, so tests can set up rows in past
 * Periods through this client. A new guard of that kind does the same.
 */
export function adminClient(): SupabaseClient {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SECRET_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Categories created by tests are named "Teste …" and removed afterwards. */
export const TEST_PREFIX = "Teste";

export async function deleteTestCategories() {
  // Transactions refer to Categories, so they go first.
  await resetLedger();
  const { error } = await adminClient()
    .from("categories")
    .delete()
    .ilike("name", `${TEST_PREFIX}%`);
  if (error) throw new Error(`cleanup failed: ${error.message}`);
}

/**
 * Removes every Planned item, Transaction, Reserve and Balance adjustment, and
 * the Opening balance, bypassing RLS.
 */
export async function resetLedger() {
  const admin = adminClient();
  // The database refuses any write that would leave a Reserve below zero or
  // touch an archived one, even from the service role. So each Reserve is first
  // restored, under a name of its own, with enough money to absorb any delete.
  const reserves = await admin.from("reserves").select("id");
  if (reserves.error) throw new Error(`cleanup failed: ${reserves.error.message}`);
  for (const { id } of reserves.data) {
    const { error } = await admin
      .from("reserves")
      .update({ name: id, archived_at: null, starting_balance: 1_000_000_000_000 })
      .eq("id", id);
    if (error) throw new Error(`cleanup failed: ${error.message}`);
  }
  // Planned items refer to Categories and Reserves, so they go first.
  for (const table of ["planned_items", "balance_adjustments", "transactions", "reserves"]) {
    const { error } = await admin.from(table).delete().not("id", "is", null);
    if (error) throw new Error(`cleanup failed: ${error.message}`);
  }
  const opening = await admin.from("opening_balance").delete().eq("id", true);
  if (opening.error) throw new Error(`cleanup failed: ${opening.error.message}`);
}
