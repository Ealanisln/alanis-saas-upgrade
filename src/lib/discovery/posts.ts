import { groq, stegaClean } from "next-sanity";
import type { Locale } from "@/config/i18n";
import { canonicalUrl } from "@/lib/site-origin";
import { safeFetch } from "@/sanity/lib/client";
import { getLocalizedValue, resolveAuthorName } from "@/sanity/lib/i18n";
import type { I18nValue } from "@/sanity/lib/types";
import { getDiscoveryCopy } from "./copy";

/** Most recent posts listed in the feed. */
const MAX_POSTS = 50;

// Same filter and ordering as portfolioPostsQuery (src/sanity/lib/queries.ts),
// with only the fields a feed entry needs. Localized fields are fetched whole
// and resolved by getLocalizedValue so the fallback chain cannot drift from
// the blog pages.
const discoveryPostsQuery = groq`*[_type == "post" && defined(slug.current)]
  | order(coalesce(publishedAt, _createdAt) desc)[0...${MAX_POSTS}]{
    _id,
    _createdAt,
    publishedAt,
    "slug": slug.current,
    title,
    smallDescription,
    "author": author->name
  }`;

/** A post as the query above returns it. Every field may be missing. */
export interface RawDiscoveryPost {
  _id?: string;
  _createdAt?: string;
  publishedAt?: string;
  slug?: string;
  title?: I18nValue<string>[];
  smallDescription?: I18nValue<string>[];
  author?: string;
}

/** A post that is safe to publish: every field is present, clean and valid. */
export interface DiscoveryPost {
  id: string;
  title: string;
  /** Canonical absolute URL (English without /en). */
  url: string;
  /** Single paragraph; empty when the post has none. */
  description: string;
  date: Date;
  author: string;
}

// These files are consumed by machines, so every CMS string is stega-cleaned:
// safeFetch is draft-aware and an invisible character would corrupt a URL or
// a date (see the same guard in src/app/sitemap.ts).
function cleanText(value: unknown): string {
  return typeof value === "string" ? stegaClean(value).trim() : "";
}

/**
 * Turn raw query results into publishable posts, dropping any post without a
 * slug, a title or a parseable date rather than emitting a broken entry.
 */
export function normalizePosts(
  rawPosts: RawDiscoveryPost[],
  locale: Locale,
): DiscoveryPost[] {
  if (!Array.isArray(rawPosts)) return [];

  const fallbackAuthor = getDiscoveryCopy(locale).portfolio.hero.name;
  const posts: DiscoveryPost[] = [];

  for (const raw of rawPosts) {
    if (!raw) continue;

    const slug = cleanText(raw.slug);
    const title = cleanText(getLocalizedValue(raw.title, locale));
    const date = new Date(
      cleanText(raw.publishedAt) || cleanText(raw._createdAt),
    );
    if (!slug || !title || Number.isNaN(date.getTime())) continue;

    posts.push({
      id: cleanText(raw._id) || slug,
      title,
      url: canonicalUrl(locale, `/blog/${encodeURIComponent(slug)}`),
      description: cleanText(getLocalizedValue(raw.smallDescription, locale)),
      date,
      author: resolveAuthorName(raw.author, fallbackAuthor),
    });
  }

  return posts;
}

/**
 * Published posts for the discovery files, newest first. Never throws: a
 * Sanity outage yields an empty list so the files are still served.
 */
export async function fetchDiscoveryPosts(
  locale: Locale,
): Promise<DiscoveryPost[]> {
  try {
    const rawPosts = await safeFetch<RawDiscoveryPost>(discoveryPostsQuery);
    return normalizePosts(rawPosts, locale);
  } catch (error) {
    console.error("Discovery posts fetch error:", error);
    return [];
  }
}
