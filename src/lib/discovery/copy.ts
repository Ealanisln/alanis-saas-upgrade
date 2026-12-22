import type { Locale } from "@/config/i18n";
import enHome from "../../../messages/en/home.json";
import enPortfolio from "../../../messages/en/portfolio.json";
import esHome from "../../../messages/es/home.json";
import esPortfolio from "../../../messages/es/portfolio.json";

export type PortfolioCopy = typeof enPortfolio;
export type HomeCopy = typeof enHome;

export interface DiscoveryCopy {
  home: HomeCopy;
  portfolio: PortfolioCopy;
}

/**
 * The portfolio copy is final and verbatim, so the discovery files (llms.txt,
 * RSS feed, manifest) read the same message files the pages render from
 * instead of restating any of it.
 */
const COPY: Record<Locale, DiscoveryCopy> = {
  en: { home: enHome, portfolio: enPortfolio },
  es: { home: esHome, portfolio: esPortfolio },
};

export function getDiscoveryCopy(locale: Locale): DiscoveryCopy {
  return COPY[locale];
}

/** How long CDNs may serve a discovery file before revalidating, in seconds. */
export const DISCOVERY_MAX_AGE = 3600;

export const DISCOVERY_CACHE_CONTROL = `public, max-age=0, s-maxage=${DISCOVERY_MAX_AGE}, stale-while-revalidate=86400`;
