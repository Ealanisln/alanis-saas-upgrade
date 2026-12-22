/**
 * schema.org JSON-LD builders. Pure functions: same input, same output, no
 * I/O, so every page's structured data is unit-tested here.
 *
 * Entity graph. The Person and the WebSite have one `@id` each, identical in
 * both locales, so /, /es and every blog page describe the same two entities
 * instead of minting a new anonymous one per page.
 *
 * Facts about the person are read from the published copy (messages/**) and
 * PORTFOLIO_CONTACT, never typed here. A property the copy does not state is
 * left out rather than guessed.
 */
import { PORTFOLIO_CONTACT } from "@/config/contact";
import { siteConfig, type Locale } from "@/config/i18n";
import { SITE_URL } from "@/config/site";
import { generateLocalizedUrl } from "@/lib/seo";
import enHome from "../../messages/en/home.json";
import enPortfolio from "../../messages/en/portfolio.json";
import esHome from "../../messages/es/home.json";
import esPortfolio from "../../messages/es/portfolio.json";

export type JsonLdNode = Record<string, unknown>;

const SCHEMA_CONTEXT = "https://schema.org";

export const PERSON_ID = `${SITE_URL}/#person`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

/**
 * ISO 3166-1 code for the city the footer copy states. The one value here
 * that is not read from the copy: the copy names the city, not its country
 * code. Emitted only together with a locality parsed from the copy.
 */
const ADDRESS_COUNTRY = "MX";

/** The slice of the message files the builders read */
export interface ProfileCopy {
  home: {
    meta: { description: string };
    jsonLd: { name: string; jobTitle: string };
  };
  portfolio: {
    skills: { groups: { items: string[] }[] };
    /** Section strings plus one object per job; only the jobs are read */
    experience: Record<string, unknown>;
    footer: { copy: string };
  };
}

const PROFILE_COPY: Record<Locale, ProfileCopy> = {
  en: { home: enHome, portfolio: enPortfolio },
  es: { home: esHome, portfolio: esPortfolio },
};

export function getProfileCopy(locale: Locale): ProfileCopy {
  return PROFILE_COPY[locale];
}

/**
 * Serializes JSON-LD for an inline <script>. `<` is escaped so a CMS value
 * such as "</script>" cannot close the element; `>`, `&` and the two JS line
 * separators are escaped for the same class of parser surprises. The result
 * is still valid JSON that parses back to the same data.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** ISO 8601 timestamp, or undefined for a missing or unparseable date */
function toIsoDate(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/**
 * datePublished / dateModified for a post. Without a publish date neither is
 * emitted: claiming "today" or a bare modification date would be invented.
 * dateModified is Sanity's `_updatedAt` when that is a later edit, otherwise
 * the publish date (a post dated after its last edit was not modified before
 * it was published).
 */
function postDates(
  publishedAt: string | null | undefined,
  updatedAt: string | null | undefined,
): { datePublished?: string; dateModified?: string } {
  const datePublished = toIsoDate(publishedAt);
  if (!datePublished) return {};

  const updated = toIsoDate(updatedAt);
  return {
    datePublished,
    dateModified: updated && updated > datePublished ? updated : datePublished,
  };
}

/**
 * City from the footer line, "© 2026 <name>. <city> · GMT-6.": the text
 * between the name and the "·" separator. Undefined when the line no longer
 * has that shape, so a copy change drops the address instead of emitting
 * a wrong one.
 */
function cityFromFooter(footer: string, name: string): string | undefined {
  const nameEnd = footer.indexOf(name);
  if (nameEnd === -1) return undefined;

  const afterName = footer.slice(nameEnd + name.length);
  if (!afterName.includes("·")) return undefined;

  const city = afterName
    .split("·")[0]
    .replace(/^[\s.,—-]+/, "")
    .trim();
  return city || undefined;
}

/**
 * Organizations of the experience entries that are still running.
 *
 * An entry is a job when it has `dates` and `org` strings. It is current when
 * its date range ("Feb 2026 — Present" / "Feb 2026 — Actual") has an end part
 * with no digits, which holds in both locales without matching the word.
 * `org` reads "<name> — <descriptor>"; without the dash the whole string is
 * the name.
 */
function currentOrganizations(
  experience: Record<string, unknown>,
): JsonLdNode[] {
  return Object.values(experience).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const { dates, org } = entry as { dates?: unknown; org?: unknown };
    if (typeof dates !== "string" || typeof org !== "string") return [];

    const range = dates.split("—");
    const end = range.length === 2 ? range[1].trim() : "";
    if (!end || /\d/.test(end)) return [];

    const [name, ...descriptor] = org.split("—").map((part) => part.trim());
    if (!name) return [];

    const description = descriptor.join(" — ");
    return [
      {
        "@type": "Organization",
        name,
        ...(description && { description }),
      },
    ];
  });
}

/**
 * The site owner. Same `@id`, name, url, email and sameAs in both locales;
 * jobTitle, description and the copy-derived lists follow the page language.
 */
export function buildPerson(
  locale: Locale,
  copy: ProfileCopy = getProfileCopy(locale),
): JsonLdNode {
  const { home, portfolio } = copy;
  const name = home.jsonLd.name;

  const knowsAbout = [
    ...new Set(portfolio.skills.groups.flatMap((group) => group.items)),
  ];
  const worksFor = currentOrganizations(portfolio.experience);
  const city = cityFromFooter(portfolio.footer.copy, name);

  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name,
    jobTitle: home.jsonLd.jobTitle,
    description: home.meta.description,
    url: SITE_URL,
    email: PORTFOLIO_CONTACT.email,
    sameAs: [PORTFOLIO_CONTACT.github, PORTFOLIO_CONTACT.linkedin],
    ...(knowsAbout.length > 0 && { knowsAbout }),
    ...(worksFor.length > 0 && { worksFor }),
    ...(city && {
      address: {
        "@type": "PostalAddress",
        addressLocality: city,
        addressCountry: ADDRESS_COUNTRY,
      },
    }),
  };
}

/**
 * Short form of the Person for pages that do not carry the full node (blog
 * index, posts). The `@id` ties it to the home page's Person; name and url
 * are repeated because Google's Article guidelines ask for both on an author.
 */
export function buildPersonReference(locale: Locale): JsonLdNode {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: getProfileCopy(locale).home.jsonLd.name,
    url: SITE_URL,
  };
}

/** The site as a whole. Emitted on the home pages only. */
export function buildWebSite(locale: Locale): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: siteConfig.name,
    // Bare domain, the alternate Google's site-name guidelines suggest
    alternateName: new URL(SITE_URL).hostname.replace(/^www\./, ""),
    url: SITE_URL,
    inLanguage: locale,
    publisher: { "@id": PERSON_ID },
    author: { "@id": PERSON_ID },
  };
}

/**
 * The home page as a ProfilePage about the Person. No dateCreated or
 * dateModified: nothing in the repo records when the profile copy changed.
 *
 * The Person is nested in mainEntity, not referenced by @id: Google's
 * ProfilePage docs require mainEntity.name and do not say a bare reference to
 * a sibling node is accepted. It keeps its @id, so WebSite and the blog posts
 * still point at the same entity.
 */
export function buildProfilePage(locale: Locale): JsonLdNode {
  const url = generateLocalizedUrl(locale, "/");

  return {
    "@type": "ProfilePage",
    // "/#profilepage" on the English home, "/es#profilepage" on the Spanish
    "@id": `${url}${url === SITE_URL ? "/" : ""}#profilepage`,
    url,
    name: getProfileCopy(locale).home.jsonLd.name,
    inLanguage: locale,
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: buildPerson(locale),
  };
}

/** Everything the home page emits, as one graph so the @id links resolve */
export function buildHomeGraph(locale: Locale): {
  "@context": string;
  "@graph": JsonLdNode[];
} {
  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [buildWebSite(locale), buildProfilePage(locale)],
  };
}

export interface BlogListItemInput {
  slug?: string | null;
  headline: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  /**
   * False when the post is shown through a fallback translation. Its text is
   * then not in the route's language, so inLanguage is left out.
   */
  inRequestedLanguage: boolean;
}

export interface BlogInput {
  locale: Locale;
  name: string;
  description: string;
  posts: BlogListItemInput[];
}

/** The blog index. Author and publisher are the Person: a personal blog. */
export function buildBlog({
  locale,
  name,
  description,
  posts,
}: BlogInput): JsonLdNode {
  const person = buildPersonReference(locale);

  const blogPost = posts.flatMap((post) => {
    // No slug, no URL to point at
    if (!post.slug) return [];
    return [
      {
        "@type": "BlogPosting",
        headline: post.headline,
        url: generateLocalizedUrl(locale, `/blog/${post.slug}`),
        ...postDates(post.publishedAt, post.updatedAt),
        ...(post.inRequestedLanguage && { inLanguage: locale }),
        author: person,
      },
    ];
  });

  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Blog",
    name,
    description,
    url: generateLocalizedUrl(locale, "/blog"),
    inLanguage: locale,
    author: person,
    publisher: person,
    ...(blogPost.length > 0 && { blogPost }),
  };
}

export interface BlogPostingInput {
  locale: Locale;
  slug: string;
  headline: string;
  description?: string | null;
  /** Absolute URL of the post's cover image, when it has one */
  coverImageUrl?: string | null;
  publishedAt?: string | null;
  /** Sanity `_updatedAt` */
  updatedAt?: string | null;
  /** False when title or body come from a fallback translation */
  inRequestedLanguage: boolean;
}

/** A single post, following Google's Article structured-data guidelines */
export function buildBlogPosting({
  locale,
  slug,
  headline,
  description,
  coverImageUrl,
  publishedAt,
  updatedAt,
  inRequestedLanguage,
}: BlogPostingInput): JsonLdNode {
  const url = generateLocalizedUrl(locale, `/blog/${slug}`);
  const person = buildPersonReference(locale);

  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BlogPosting",
    headline,
    ...(description && { description }),
    // Without a cover, the post's generated OG image: the same URL the
    // page's og:image uses, which exists for every post
    image:
      coverImageUrl ||
      generateLocalizedUrl(locale, `/blog/${slug}/opengraph-image`),
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    ...postDates(publishedAt, updatedAt),
    ...(inRequestedLanguage && { inLanguage: locale }),
    author: person,
    publisher: person,
  };
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

/** Breadcrumb trail. Callers pass URLs from generateLocalizedUrl. */
export function buildBreadcrumbList(items: BreadcrumbItem[]): JsonLdNode {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
