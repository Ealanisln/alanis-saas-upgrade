import { Metadata } from "next";
import { siteConfig, isValidLocale, type Locale } from "@/config/i18n";
import { SITE_URL, TWITTER_HANDLE } from "@/config/site";

interface SEOConfig {
  title: string;
  description: string;
  keywords?: string[];
  ogImage?: string;
  canonical?: string;
  type?: "website" | "article" | "profile";
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  section?: string;
}

const defaultConfig = {
  siteName: siteConfig.name,
  siteUrl: SITE_URL,
  defaultTitle: "Alanis - Web Developer",
  defaultDescription:
    "Desarrollador full-stack especializado en crear aplicaciones web robustas, escalables y fáciles de usar.",
  twitterHandle: TWITTER_HANDLE,
  locale: "es_ES",
};

/**
 * Generates comprehensive metadata for Next.js pages
 */
export function generateMetadata(config: SEOConfig): Metadata {
  const {
    title,
    description,
    keywords = [],
    ogImage = siteConfig.images.ogImage,
    canonical,
    type = "website",
    publishedTime,
    modifiedTime,
    author,
    section,
  } = config;

  const fullTitle = title.includes(defaultConfig.siteName)
    ? title
    : `${title} | ${defaultConfig.siteName}`;

  const canonicalUrl = canonical
    ? `${defaultConfig.siteUrl}${canonical}`
    : undefined;

  const metadata: Metadata = {
    title: fullTitle,
    description,
    keywords: keywords.length > 0 ? keywords : undefined,
    authors: author ? [{ name: author }] : [{ name: defaultConfig.siteName }],
    creator: defaultConfig.siteName,
    publisher: defaultConfig.siteName,
    alternates: canonicalUrl ? { canonical: canonicalUrl } : undefined,
    openGraph: {
      type,
      locale: defaultConfig.locale,
      url: canonicalUrl || defaultConfig.siteUrl,
      siteName: defaultConfig.siteName,
      title: fullTitle,
      description,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      ...(type === "article" && {
        publishedTime,
        modifiedTime,
        authors: author ? [author] : undefined,
        section,
      }),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage],
      creator: defaultConfig.twitterHandle,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };

  return metadata;
}

/**
 * Builds the absolute URL that actually answers 200 for a locale and path:
 * English at the root (never /en), Spanish under /es, and no trailing slash,
 * so the home pages are the bare origin and `${origin}/es`.
 */
function buildLocalizedUrl(locale: Locale, path: string): string {
  const withLeadingSlash = path.startsWith("/") ? path : `/${path}`;
  // "/" collapses to "" and "/blog/" to "/blog"
  const normalizedPath = withLeadingSlash.replace(/\/+$/, "");
  const localePrefix = locale === "en" ? "" : `/${locale}`;

  return `${SITE_URL}${localePrefix}${normalizedPath}`;
}

/**
 * Generates proper alternates (canonical + hreflang) for multi-language pages
 * @param locale - Current locale ('en' or 'es')
 * @param path - Path without locale prefix (e.g., '/about', '/blog/post-slug')
 * @returns Alternates object with canonical and language links
 * @throws Error if locale is invalid
 */
export function generateAlternates(locale: string, path: string) {
  // Validate locale
  if (!isValidLocale(locale)) {
    throw new Error(`Invalid locale: ${locale}. Must be one of: en, es`);
  }

  return {
    canonical: buildLocalizedUrl(locale, path),
    languages: {
      en: buildLocalizedUrl("en", path),
      es: buildLocalizedUrl("es", path),
      "x-default": buildLocalizedUrl("en", path), // Default to English
    },
  };
}

/**
 * Generates a localized URL with proper locale prefix
 * @param locale - Current locale ('en' or 'es')
 * @param path - Path without locale prefix (e.g., '/about', '/blog')
 * @returns Full URL with locale prefix (English at root, Spanish at /es), no trailing slash
 * @throws Error if locale is invalid
 * @example
 * generateLocalizedUrl('en', '/about') // Returns: 'https://www.alanis.dev/about'
 * generateLocalizedUrl('es', '/about') // Returns: 'https://www.alanis.dev/es/about'
 */
export function generateLocalizedUrl(locale: string, path: string): string {
  // Validate locale
  if (!isValidLocale(locale)) {
    throw new Error(`Invalid locale: ${locale}. Must be one of: en, es`);
  }

  return buildLocalizedUrl(locale, path);
}

/**
 * Converts locale string to proper locale code for metadata
 * @param locale - Current locale ('en' or 'es')
 * @returns Locale code in format 'en_US' or 'es_ES'
 * @throws Error if locale is invalid
 * @example
 * getLocaleCode('en') // Returns: 'en_US'
 * getLocaleCode('es') // Returns: 'es_ES'
 */
export function getLocaleCode(locale: string): string {
  // Validate locale
  if (!isValidLocale(locale)) {
    throw new Error(`Invalid locale: ${locale}. Must be one of: en, es`);
  }

  const localeMap: Record<Locale, string> = {
    en: "en_US",
    es: "es_ES",
  };

  return localeMap[locale as Locale];
}

const seoUtils = {
  generateMetadata,
  generateAlternates,
  defaultConfig,
};

export default seoUtils;
