/**
 * The in-app path to return to after signing in. Anything that isn't a plain
 * same-site path (e.g. `//evil.example` or `https://…`) falls back to home, so
 * the `next` parameter can't be used to send a Partner to another site.
 */
export function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}
