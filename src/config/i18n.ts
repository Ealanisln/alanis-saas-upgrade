import { SITE_URL } from "./site";

export const defaultLocale = "en" as const;
export const locales = ["en", "es"] as const;

export type Locale = (typeof locales)[number];

/**
 * Validates if a given locale string is a valid locale
 * @param locale - The locale string to validate
 * @returns True if locale is valid, false otherwise
 */
export function isValidLocale(locale: string): locale is Locale {
  return locales.includes(locale as Locale);
}

export const localeConfig = {
  en: {
    name: "English",
    flag: "🇺🇸",
    dir: "ltr" as const,
  },
  es: {
    name: "Español",
    flag: "🇲🇽",
    dir: "ltr" as const,
  },
} as const;

// Site configuration pulled from environment variables
export const siteConfig = {
  url: SITE_URL,
  name: "Alanis Dev",
  author: "Emmanuel Alanis",
  contact: {
    email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "emmanuel@alanis.dev",
  },
  social: {
    github:
      process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com/Ealanisln",
    linkedin:
      process.env.NEXT_PUBLIC_LINKEDIN_URL ||
      "https://www.linkedin.com/in/ealanis/",
    twitter:
      process.env.NEXT_PUBLIC_TWITTER_URL || "https://twitter.com/ealanisln",
  },
  images: {
    logo: "/images/logo.png",
    // The default locale's social card, served by src/app/og/[name]/route.tsx.
    // Written out here because @/lib/og/profile-card imports this file; a
    // test keeps it equal to profileCardPath(defaultLocale).
    ogImage: `/og/profile-${defaultLocale}.png`,
  },
} as const;

// Navigation paths that need translation
export const navigationPaths = {
  home: { en: "/", es: "/es" },
  about: { en: "/about", es: "/es/about" },
  blog: { en: "/blog", es: "/es/blog" },
  contact: { en: "/contact", es: "/es/contact" },
} as const;
