import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import { supabaseEnv } from "./env";

/**
 * Supabase client for Server Components and Server Actions, acting as the
 * signed-in Partner (or as nobody). Row Level Security decides what it sees.
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  // Talking to Supabase is request-time I/O (and its session check reads the
  // clock), so it must never run while Next.js prerenders a page.
  await io();
  const { url, publishableKey } = supabaseEnv();
  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, which can't set cookies. The proxy
          // refreshes the session on every request, so this is safe to skip.
        }
      },
    },
  });
}
