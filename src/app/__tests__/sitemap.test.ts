import { describe, it, expect, vi, beforeEach } from "vitest";

// safeFetch now routes through getSanityClient(), so inside a draft-mode
// request it returns stega-encoded strings. The sitemap is a plain route that
// never opted into that, so it is exercised here with draft-shaped values.
const mockSafeFetch = vi.fn();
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
