// Local development and test accounts only. Never run against production.
// Ana and Bruno, the two Partners, with the password `senha-de-teste`. Their
// ids are fixed so tests can refer to them. Safe to run again: an account
// that exists is left as it is.

import { inArray } from "drizzle-orm";

import { user } from "../src/db/schema";
import { createPartner } from "../src/lib/auth/accounts";

import { openDatabase } from "./db";

const PASSWORD = "senha-de-teste";
const SEED = [
  { id: "00000000-0000-4000-8000-00000000000a", email: "ana@financas.test", name: "Ana" },
  { id: "00000000-0000-4000-8000-00000000000b", email: "bruno@financas.test", name: "Bruno" },
];

async function main() {
  const { db, close } = openDatabase();
  try {
    const existing = await db
      .select({ id: user.id })
      .from(user)
      .where(inArray(user.id, SEED.map((partner) => partner.id)));
    const present = new Set(existing.map((row) => row.id));
    for (const partner of SEED) {
      if (present.has(partner.id)) continue;
      const result = await createPartner(db, { ...partner, password: PASSWORD });
      if (!result.ok) throw new Error(`${partner.email}: ${result.error}`);
      console.log(`Seeded ${partner.email}`);
    }
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
