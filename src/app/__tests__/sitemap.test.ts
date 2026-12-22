import { describe, it, expect, vi, beforeEach } from "vitest";

// safeFetch now routes through getSanityClient(), so inside a draft-mode
// request it returns stega-encoded strings. The sitemap is a plain route that
// never opted into that, so it is exercised here with draft-shaped values.
const mockSafeFetch = vi.fn();
vi.mock("@/config/site", () => ({
  SITE_URL: "https://www.alanis.dev",
  TWITTER_HANDLE: "@ealanisln",
}));
vi.mock("@/sanity/lib/client", () => ({
  safeFetch: (query: string) => mockSafeFetch(query),
}));

/**
 * Minimal reimplementation of `vercelStegaEncode` (see @vercel/stega dist).
 * Kept local so the tests do not depend on a transitive package.
 */
const STEGA_CHARS = ["​", "‌", "‍", "﻿"];
function stegaEncode(value: string, editInfo: Record<string, string>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(editInfo));
  let payload = STEGA_CHARS[0].repeat(4);
  for (const byte of bytes) {
    payload +=
      STEGA_CHARS[(byte >> 6) & 3] +
      STEGA_CHARS[(byte >> 4) & 3] +
      STEGA_CHARS[(byte >> 2) & 3] +
      STEGA_CHARS[byte & 3];
  }
  return `${value}${payload}`;
}

const editInfo = { origin: "sanity.io", href: "/studio" };

describe("sitemap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("builds blog URLs for every locale from published values", async () => {
    mockSafeFetch.mockResolvedValue([
      { slug: "my-post", _updatedAt: "2026-06-28T12:00:00.000Z" },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls.some((url) => url.endsWith("/blog/my-post"))).toBe(true);
    expect(urls.some((url) => url.endsWith("/es/blog/my-post"))).toBe(true);
  });

  it("serves every URL from the canonical www origin", async () => {
    mockSafeFetch.mockResolvedValue([
      { slug: "my-post", _updatedAt: "2026-06-28T12:00:00.000Z" },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toEqual([
      "https://www.alanis.dev",
      "https://www.alanis.dev/es",
      "https://www.alanis.dev/blog",
      "https://www.alanis.dev/es/blog",
      "https://www.alanis.dev/blog/my-post",
      "https://www.alanis.dev/es/blog/my-post",
    ]);
  });

  it("lists en, es and x-default alternates on every entry", async () => {
    mockSafeFetch.mockResolvedValue([
      { slug: "my-post", _updatedAt: "2026-06-28T12:00:00.000Z" },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const entries = await sitemap();

    for (const entry of entries) {
      expect(Object.keys(entry.alternates?.languages ?? {})).toEqual([
        "en",
        "es",
        "x-default",
      ]);
    }
    const esPost = entries.find((entry) =>
      entry.url.endsWith("/es/blog/my-post"),
    );
    expect(esPost?.alternates?.languages).toEqual({
      en: "https://www.alanis.dev/blog/my-post",
      es: "https://www.alanis.dev/es/blog/my-post",
      "x-default": "https://www.alanis.dev/blog/my-post",
    });
    const esHome = entries.find(
      (entry) => entry.url === "https://www.alanis.dev/es",
    );
    expect(esHome?.alternates?.languages).toEqual({
      en: "https://www.alanis.dev",
      es: "https://www.alanis.dev/es",
      "x-default": "https://www.alanis.dev",
    });
  });

  it("dates the blog index with the newest post and leaves the home undated", async () => {
    mockSafeFetch.mockResolvedValue([
      { slug: "older", _updatedAt: "2026-05-01T08:00:00.000Z" },
      { slug: "newest", _updatedAt: "2026-06-28T12:00:00.000Z" },
      { slug: "middle", _updatedAt: "2026-06-01T08:00:00.000Z" },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const entries = await sitemap();
    const byUrl = (url: string) => entries.find((entry) => entry.url === url);

    for (const url of [
      "https://www.alanis.dev/blog",
      "https://www.alanis.dev/es/blog",
    ]) {
      expect((byUrl(url)?.lastModified as Date).toISOString()).toBe(
        "2026-06-28T12:00:00.000Z",
      );
    }
    // No real source for the home pages: a per-request "now" would be a lie
    expect(byUrl("https://www.alanis.dev")).not.toHaveProperty("lastModified");
    expect(byUrl("https://www.alanis.dev/es")).not.toHaveProperty(
      "lastModified",
    );
  });

  it("omits lastModified on the blog index when there are no posts", async () => {
    mockSafeFetch.mockResolvedValue([]);
    const sitemap = (await import("../sitemap")).default;

    const entries = await sitemap();

    expect(entries).toHaveLength(4);
    for (const entry of entries) {
      expect(entry).not.toHaveProperty("lastModified");
    }
  });

  it("only asks Sanity for posts that have a slug, and skips any that slip through", async () => {
    mockSafeFetch.mockResolvedValue([
      { slug: null, _updatedAt: "2026-06-28T12:00:00.000Z" },
      { slug: "my-post", _updatedAt: "2026-06-28T12:00:00.000Z" },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(mockSafeFetch.mock.calls[0][0]).toContain("defined(slug.current)");
    expect(urls.some((url) => /null|undefined|\/$/.test(url))).toBe(false);
    expect(urls).toHaveLength(6);
  });

  it("REGRESSION: emits no stega characters in sitemap URLs under draft mode", async () => {
    mockSafeFetch.mockResolvedValue([
      {
        slug: stegaEncode("my-post", editInfo),
        _updatedAt: "2026-06-28T12:00:00.000Z",
      },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const entries = await sitemap();
    const blogEntry = entries.find((entry) => entry.url.includes("my-post"));

    expect(blogEntry?.url).not.toMatch(/[​‌‍﻿]/);
  });

  it("REGRESSION: keeps lastModified a valid date when _updatedAt is stega-encoded", async () => {
    mockSafeFetch.mockResolvedValue([
      {
        slug: "my-post",
        _updatedAt: stegaEncode("2026-06-28T12:00:00.000Z", editInfo),
      },
    ]);
    const sitemap = (await import("../sitemap")).default;

    const entries = await sitemap();
    const blogEntry = entries.find((entry) => entry.url.includes("my-post"));

    // Next serializes lastModified with toISOString(); an Invalid Date throws
    expect(() => (blogEntry?.lastModified as Date).toISOString()).not.toThrow();
  });
});
