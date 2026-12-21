import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Create the next-intl handler using the routing configuration
const intlMiddleware = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Handle malformed URLs with encoded special characters
  if (/%24|%26|%3C|%3E/i.test(pathname) || /[$&<>]/.test(pathname)) {
    return new NextResponse(null, { status: 404 });
  }

  // Redirect legacy /en URLs to root (English is at root, not /en)
  // This fixes "Duplicate without user-selected canonical" issues in GSC
  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const newPathname =
      pathname === "/en" ? "/" : pathname.replace(/^\/en/, "");
    const url = request.nextUrl.clone();
    url.pathname = newPathname;
    return NextResponse.redirect(url, 301);
  }

  // Get the response from next-intl middleware
  const response = intlMiddleware(request);

  // Extract locale from URL path and set both header and cookie for root layout
  // Cookies are more reliably accessible in server components than middleware headers
  const locale =
    pathname === "/es" || pathname.startsWith("/es/") ? "es" : "en";
  response.headers.set("x-locale", locale);
  // Only emit Set-Cookie when the value actually changes: an unconditional
  // Set-Cookie on every response can keep the CDN from caching ISR pages
  if (request.cookies.get("x-locale")?.value !== locale) {
    response.cookies.set("x-locale", locale, {
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }

  return response;
}

export const config = {
  // Match all paths except static files, api routes, and studio
  matcher: ["/((?!api|_next|_vercel|studio|.*\\..*).*)", "/"],
};
