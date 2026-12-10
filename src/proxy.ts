import { type NextRequest, NextResponse } from "next/server";

import { getAuth } from "@/lib/auth/auth";

/** Pages a signed-out visitor may open. Everything else needs a Partner. */
const PUBLIC_PATHS = ["/entrar"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * The visitor's session, with any refreshed cookie to pass on. When it can't
 * be read (the database is down), the visitor counts as signed out, so the
 * sign-in page still loads; signing in then reports the failure.
 */
async function readSession(request: NextRequest) {
  try {
    const { headers, response } = await getAuth().api.getSession({
      headers: request.headers,
      returnHeaders: true,
    });
    return { sessionHeaders: headers, signedIn: Boolean(response) };
  } catch (error) {
    console.error("Couldn't read the session; treating the visitor as signed out", error);
    return { sessionHeaders: new Headers(), signedIn: false };
  }
}

/**
 * Sends signed-out visitors to sign-in, and passes on the session cookie when
 * Better Auth refreshes it (at most daily). Runs on Node, so it reads the
 * session from the database. Data is guarded again by `withPartner`.
 */
export async function proxy(request: NextRequest) {
  const { sessionHeaders, signedIn } = await readSession(request);
  const { pathname, search } = request.nextUrl;

  const withSessionCookies = (response: NextResponse) => {
    for (const cookie of sessionHeaders.getSetCookie()) {
      response.headers.append("set-cookie", cookie);
    }
    return response;
  };

  if (!signedIn && !isPublic(pathname)) {
    const target = new URL("/entrar", request.url);
    target.searchParams.set("next", `${pathname}${search}`);
    return withSessionCookies(NextResponse.redirect(target));
  }
  if (signedIn && pathname === "/entrar") {
    return withSessionCookies(NextResponse.redirect(new URL("/", request.url)));
  }
  return withSessionCookies(NextResponse.next({ request }));
}

export const config = {
  matcher: [
    // The manifest is public: browsers fetch it without cookies.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
