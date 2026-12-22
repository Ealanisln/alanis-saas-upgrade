import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchDiscoveryPosts, normalizePosts } from "../posts";

const mockSafeFetch = vi.fn();
vi.mock("@/sanity/lib/client", () => ({
  safeFetch: (query: string) => mockSafeFetch(query),
}));

const rawPost = {
  _id: "p1",
  _createdAt: "2026-06-01T10:00:00.000Z",
  publishedAt: "2026-06-28T12:00:00.000Z",
  slug: "my-post",
  title: [
    { _key: "en", value: "My post" },
    { _key: "es", value: "Mi artículo" },
  ],
  smallDescription: [
    { _key: "en", value: "English summary" },
    { _key: "es", value: "Resumen en español" },
  ],
  author: "Emmanuel Alanis",
};

describe("normalizePosts", () => {
  it("builds English URLs on the canonical origin without an /en prefix", () => {
    const [post] = normalizePosts([rawPost], "en");

    expect(post.url).toBe("https://www.alanis.dev/blog/my-post");
    expect(post.title).toBe("My post");
    expect(post.description).toBe("English summary");
    expect(post.author).toBe("Emmanuel Alanis");
    expect(post.date.toISOString()).toBe("2026-06-28T12:00:00.000Z");
  });

  it("builds Spanish URLs under /es with the Spanish copy", () => {
    const [post] = normalizePosts([rawPost], "es");

    expect(post.url).toBe("https://www.alanis.dev/es/blog/my-post");
    expect(post.title).toBe("Mi artículo");
    expect(post.description).toBe("Resumen en español");
  });

  it("falls back to the English title when the locale has no translation", () => {
    const [post] = normalizePosts(
      [{ ...rawPost, title: [{ _key: "en", value: "Only English" }] }],
      "es",
    );

    expect(post.title).toBe("Only English");
  });

  it("falls back to _createdAt when publishedAt is missing", () => {
    const [post] = normalizePosts(
      [{ ...rawPost, publishedAt: undefined }],
      "en",
    );

    expect(post.date.toISOString()).toBe("2026-06-01T10:00:00.000Z");
  });

  it("skips posts without a slug, a title or a valid date", () => {
    const posts = normalizePosts(
      [
        { ...rawPost, _id: "no-slug", slug: undefined },
        { ...rawPost, _id: "blank-slug", slug: "  " },
        { ...rawPost, _id: "no-title", title: undefined },
        {
          ...rawPost,
          _id: "bad-date",
          publishedAt: "not-a-date",
          _createdAt: undefined,
        },
        {
          ...rawPost,
          _id: "no-date",
          publishedAt: undefined,
          _createdAt: undefined,
        },
        null,
        rawPost,
      ] as never,
      "en",
    );

    expect(posts.map((post) => post.id)).toEqual(["p1"]);
  });

  it("returns an empty list for a non-array payload", () => {
    expect(normalizePosts(null as never, "en")).toEqual([]);
  });
});

describe("fetchDiscoveryPosts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns normalized posts", async () => {
    mockSafeFetch.mockResolvedValue([rawPost]);

    const posts = await fetchDiscoveryPosts("en");

    expect(posts).toHaveLength(1);
    expect(posts[0].url).toBe("https://www.alanis.dev/blog/my-post");
  });

  it("returns an empty list when the fetch rejects", async () => {
    mockSafeFetch.mockRejectedValue(new Error("Sanity is down"));

    await expect(fetchDiscoveryPosts("en")).resolves.toEqual([]);
  });
});
