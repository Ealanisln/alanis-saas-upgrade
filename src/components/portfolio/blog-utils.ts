import { stegaClean } from "next-sanity";
import { getLocalizedValue } from "@/sanity/lib/i18n";
import type { SanityImage } from "@/sanity/lib/types";

export interface I18nString {
  _key?: string;
  language?: string;
  value: string;
}

export interface PortfolioPost {
  _id: string;
  _createdAt: string;
  title?: I18nString[];
  slug?: { current?: string };
  smallDescription?: I18nString[];
  mainImage?: SanityImage;
  publishedAt?: string;
  categories?: I18nString[][];
  // Words in the localized body, counted in GROQ (see portfolioPostsQuery).
  // null when the post has no body
  wordCount?: number | null;
}

export const formatDate = (iso: string | undefined, locale: string) => {
  if (!iso) return "";
  // Defensive, not load-bearing: stega's default filter skips ISO-date-shaped
  // strings, so this value normally arrives clean even in draft mode. Cleaning
  // anyway costs nothing and keeps the date parseable if that filter ever
  // changes — an encoded date would otherwise fall into the NaN branch below
  // and silently render as an empty string.
  const date = new Date(stegaClean(iso));
  // A malformed CMS date must not throw during render
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "es" ? "es-MX" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    // Post dates render the same regardless of server/viewer timezone
    timeZone: "UTC",
  }).format(date);
};

// ~200 wpm reading speed, minimum 1 minute.
// The count arrives as a number computed by Sanity from the stored content, so
// unlike a string it can never carry a stega payload: preview and production
// report the same reading time without any cleaning here. Anything that is not
// a usable count (no body, or an unexpected query result) falls to the minimum
export const readMinutes = (wordCount: number | null | undefined) =>
  typeof wordCount === "number" && Number.isFinite(wordCount)
    ? Math.max(1, Math.round(wordCount / 200))
    : 1;

export const localizePortfolioPost = (post: PortfolioPost, locale: string) => ({
  key: post._id,
  // Slug feeds a URL, so it must never carry stega characters
  href: `/blog/${stegaClean(post.slug?.current) ?? ""}`,
  title: getLocalizedValue(post.title, locale) ?? "Untitled",
  excerpt: getLocalizedValue(post.smallDescription, locale) ?? "",
  category: post.categories?.[0]
    ? (getLocalizedValue(post.categories[0], locale) ?? "")
    : "",
  date: formatDate(post.publishedAt ?? post._createdAt, locale),
  minutes: readMinutes(post.wordCount),
  image: post.mainImage,
  imageAlt: post.mainImage?.alt,
});

export type CardPost = ReturnType<typeof localizePortfolioPost>;
