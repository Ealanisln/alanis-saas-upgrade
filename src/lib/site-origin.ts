import { defaultLocale, type Locale } from "@/config/i18n";

/**
 * Canonical origin of the site. The apex (alanis.dev) redirects here.
 *
 * A literal on purpose: llms.txt, the RSS feed and the manifest are read by
 * machines that keep what they are given, so a preview deployment must not
 * leak its own host into them through an environment variable.
 */
export const SITE_URL = "https://www.alanis.dev";

/**
 * Absolute canonical URL for a path in a locale. English lives at the root
 * (never under /en, which src/proxy.ts redirects away); Spanish under /es.
 *
 * @param path - Site path starting with "/", or "" for the locale home.
 */
export function canonicalUrl(locale: Locale, path = ""): string {
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return `${SITE_URL}${prefix}${path}`;
}
