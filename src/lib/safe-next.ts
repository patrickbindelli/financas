const BASE = "http://financas.invalid";

/**
 * The in-app path to return to after signing in. Anything that isn't a plain
 * same-site path (e.g. `//evil.example`, `https://…`, or `/\t/evil.example`,
 * which browsers read as `//evil.example`) falls back to home, so the `next`
 * parameter can't be used to send a Partner to another site.
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  // Browsers drop tabs and newlines in URLs, so refuse any control character.
  if (/[\x00-\x1f\x7f]/.test(value)) return "/";
  if (new URL(value, BASE).origin !== BASE) return "/";
  return value;
}
