import "server-only";

import { z } from "zod";

/**
 * The app's own address, used to build links in emails. Taken from config
 * rather than the request, so a link always points at a host that Supabase
 * allows and where the Partner's session will be.
 */
export function siteUrl(): string {
  const parsed = z.url().safeParse(process.env.SITE_URL);
  if (!parsed.success) {
    throw new Error("SITE_URL is missing or invalid. See .env.example and docs/setup.md.");
  }
  return parsed.data.replace(/\/+$/, "");
}
