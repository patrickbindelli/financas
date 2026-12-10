import { config as loadEnv } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Compose sets DATABASE_URL itself; on the host it comes from .env.local.
loadEnv({ path: ".env.local", quiet: true });

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
