import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

/**
 * Search and AI crawlers that are named explicitly so the intent to allow
 * them is unambiguous. Add or remove a crawler here only.
 */
export const NAMED_CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
  "Amazonbot",
  "CCBot",
  "meta-externalagent",
  "DuckDuckBot",
] as const;

// "/studio" has no trailing slash on purpose: robots rules are prefix
// matches, so it covers both /studio and /studio/...
const DISALLOWED_PATHS = ["/private/", "/admin/", "/studio", "/api/"];

export default function robots(): MetadataRoute.Robots {
  return {
    // A crawler that matches a named group ignores the * group entirely, so
    // every group repeats the same disallows
    rules: ["*", ...NAMED_CRAWLERS].map((userAgent) => ({
      userAgent,
      allow: "/",
      disallow: [...DISALLOWED_PATHS],
    })),
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
