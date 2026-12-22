/**
 * Single source of truth for the site origin.
 *
 * The site is served from the www host; the apex 308-redirects to it. Every
 * canonical, hreflang alternate, og:url, JSON-LD URL, sitemap <loc> and the
 * robots.txt Sitemap line must be built from SITE_URL so none of them points
 * at a redirect.
 *
 * NEXT_PUBLIC_SITE_URL overrides the origin (previews, local runs). In
 * production it must be unset or equal to DEFAULT_SITE_URL.
 */
export const DEFAULT_SITE_URL = "https://www.alanis.dev";

// Trailing slashes are stripped so `${SITE_URL}${path}` never contains "//"
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL
).replace(/\/+$/, "");

/** Handle sent as twitter:creator on every page */
export const TWITTER_HANDLE = "@ealanisln";
