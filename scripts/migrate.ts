// Applies the migrations in drizzle/ that the database doesn't have yet. The
// production container runs it before starting the server; locally,
// `pnpm db:migrate` does the same through drizzle-kit.

import { migrate } from "drizzle-orm/node-postgres/migrator";

import { openDatabase } from "./db";

async function main() {
  const { db, close } = openDatabase();
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
    console.log("Migrations applied.");
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
