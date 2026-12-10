import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "@/lib/auth/auth";

import { appDb } from "./client";
import { type PartnerDb, runAsPartner } from "./partner";

/** The Partner a request acts for. */
export type ActingPartner = { id: string };

/**
 * The one gate to financial data. Runs `fn` in a transaction acting for the
 * signed-in Partner; with no session, sends the request to sign-in instead.
 * Every account is a Partner, so a session is enough.
 */
export async function withPartner<T>(
  fn: (db: PartnerDb, partner: ActingPartner) => Promise<T>,
): Promise<T> {
  // Request data first: it makes the page dynamic before anything else runs,
  // so `next build` never prerenders it (or needs the settings).
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) redirect("/entrar");
  const partner = { id: session.user.id };
  return runAsPartner(appDb(), partner.id, (db) => fn(db, partner));
}
