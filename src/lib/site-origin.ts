import { defaultLocale, type Locale } from "@/config/i18n";
import { DEFAULT_SITE_URL } from "@/config/site";

/**
 * Canonical origin for llms.txt, the RSS feeds and the manifest.
 *
 * The production origin on purpose, not the env-overridable SITE_URL: these
 * files are read by machines that keep what they are given, so a preview
 * deployment must not leak its own host into them.
 */
export const SITE_URL = DEFAULT_SITE_URL;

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
