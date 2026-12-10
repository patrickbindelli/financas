import "server-only";

import { appDb } from "@/db/client";
import { serverEnv } from "@/lib/env";

import { type Auth, createAuth } from "./config";

let instance: Auth | undefined;

/** The app's Better Auth, made on first use. */
export function getAuth(): Auth {
  if (!instance) {
    const env = serverEnv();
    instance = createAuth(appDb(), {
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
    });
  }
  return instance;
}
