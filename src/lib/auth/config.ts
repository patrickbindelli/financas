import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import type { AppDatabase } from "@/db/partner";
import { account, session, user, verification } from "@/db/schema";

const DAY = 60 * 60 * 24;

/**
 * Better Auth on our database. The app calls it only from server code
 * (`auth.api.*`); no `/api/auth` route is mounted, so nothing outside the app
 * can reach it, and sign-up is off as well.
 */
export function createAuth(db: AppDatabase, { secret, baseURL }: { secret: string; baseURL: string }) {
  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    // 90 days without using the app ends a session; using it extends it, at
    // most once a day.
    session: { expiresIn: 90 * DAY, updateAge: DAY },
    // Every column that refers to a Partner is a uuid.
    advanced: { database: { generateId: "uuid" } },
    // Must stay last: it sets the cookies the other plugins' responses carry.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
