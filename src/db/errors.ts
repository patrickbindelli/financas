/** What the domain modules read from a database refusal. */
export type DbError = {
  /** The Postgres SQLSTATE, such as `23505` or `23514`. */
  code?: string;
  /** For a guard, the name it raises (`plan_period_closed`…). */
  message?: string;
  details?: string;
  constraint?: string;
};

function isDatabaseError(value: unknown): value is { code: string; message: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { code?: unknown }).code === "string" &&
    typeof (value as { message?: unknown }).message === "string"
  );
}

/**
 * The Postgres error behind `error`. Drizzle wraps what the driver throws
 * (`DrizzleQueryError`, with the driver's error as `cause`), and `pg` and
 * PGlite both throw errors with the SQLSTATE in `code`. Anything else (a lost
 * connection, a bug) comes back with only its message.
 */
export function dbError(error: unknown): DbError {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (isDatabaseError(current)) {
      const { code, message } = current;
      const { detail, constraint } = current as { detail?: string; constraint?: string };
      return { code, message, details: detail, constraint };
    }
    current = (current as { cause?: unknown }).cause;
  }
  return { message: error instanceof Error ? error.message : String(error) };
}
