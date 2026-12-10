import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
});

export type ServerEnv = z.infer<typeof schema>;

/**
 * The server's settings, checked when first needed rather than at import, so
 * `next build` runs without them.
 */
export function serverEnv(): ServerEnv {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(
      `Missing or invalid server settings (${missing}). See .env.example and docs/setup.md.`,
    );
  }
  return parsed.data;
}
