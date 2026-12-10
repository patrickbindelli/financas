"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getAuth } from "./auth";

/** Ends the Partner's session on this device. */
export async function signOut() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/entrar");
}
