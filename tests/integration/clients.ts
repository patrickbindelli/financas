import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Users created by supabase/seed.sql. */
export const seedUsers = {
  partnerA: { email: "ana@financas.test", password: "senha-de-teste" },
  partnerB: { email: "bruno@financas.test", password: "senha-de-teste" },
  stranger: { email: "estranho@financas.test", password: "senha-de-teste" },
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
  const { error } = await adminClient()
    .from("categories")
    .delete()
    .ilike("name", `${TEST_PREFIX}%`);
  if (error) throw new Error(`cleanup failed: ${error.message}`);
}
