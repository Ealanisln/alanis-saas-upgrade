import type { Locale } from "@/config/i18n";
import { canonicalUrl } from "@/lib/site-origin";
import { DISCOVERY_CACHE_CONTROL, getDiscoveryCopy } from "./copy";
import { fetchDiscoveryPosts, type DiscoveryPost } from "./posts";

const XML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

/**
 * Escape text for XML element content and attribute values, dropping the
 * control characters XML 1.0 cannot represent even as entities.
 */
export function escapeXml(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);
}

function element(name: string, text: string, attributes = ""): string {
  return `<${name}${attributes}>${escapeXml(text)}</${name}>`;
}

function feedItem(post: DiscoveryPost): string {
  return [
    "    <item>",
    `      ${element("title", post.title)}`,
    `      ${element("link", post.url)}`,
    `      ${element("guid", post.url, ' isPermaLink="true"')}`,
    `      ${element("pubDate", post.date.toUTCString())}`,
    ...(post.description
      ? [`      ${element("description", post.description)}`]
      : []),
    // RSS's own <author> must be an email address; dc:creator is the
    // standard way to carry a display name.
    `      ${element("dc:creator", post.author)}`,
    "    </item>",
  ].join("\n");
}

/** Build the RSS 2.0 document for a locale's blog. */
export function buildFeed(locale: Locale, posts: DiscoveryPost[]): string {
  const { portfolio: p } = getDiscoveryCopy(locale);
  const selfUrl = canonicalUrl(locale, "/feed.xml");
  const newest = posts.reduce<Date | null>(
    (latest, post) => (!latest || post.date > latest ? post.date : latest),
    null,
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    ${element("title", `${p.hero.name} — ${p.nav.blog}`)}`,
    `    ${element("link", canonicalUrl(locale, "/blog"))}`,
    `    ${element("description", p.blog.intro)}`,
    `    ${element("language", locale)}`,
    ...(newest
      ? [`    ${element("lastBuildDate", newest.toUTCString())}`]
      : []),
    `    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />`,
    ...posts.map(feedItem),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

/** Response for the /feed.xml (en) and /es/feed.xml route handlers. */
export async function feedResponse(locale: Locale): Promise<Response> {
  const posts = await fetchDiscoveryPosts(locale);

  return new Response(buildFeed(locale, posts), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": DISCOVERY_CACHE_CONTROL,
    },
  });
}
