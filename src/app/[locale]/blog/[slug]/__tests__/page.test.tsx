import { existsSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SITE_URL } from "@/config/site";
import { PERSON_ID } from "@/lib/structured-data";
import BlogPostPage, { generateMetadata } from "../page";

const { getPost } = vi.hoisted(() => ({ getPost: vi.fn() }));

vi.mock("../get-post", () => ({ getPost }));

// vitest.setup.ts mocks next/navigation without notFound; mirror the real one,
// which throws
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  },
}));

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));

vi.mock("@/sanity/lib/client", () => ({
  urlFor: () => {
    const builder = {
      width: () => builder,
      height: () => builder,
      url: () => "/mock-image.jpg",
    };
    return builder;
  },
}));

// The real module pulls in the lazy syntax highlighter; the header under test
// does not need it
vi.mock("@/components/Blog/PortableText", () => ({
  portableTextComponents: {},
}));

const params = Promise.resolve({ slug: "my-post", locale: "en" });

const rawPost = {
  _id: "post-1",
  _type: "post",
  currentSlug: "my-post",
  title: [{ _key: "en", value: "My post" }],
  smallDescription: [{ _key: "en", value: "A short description" }],
  body: [{ _key: "en", value: [] }],
  publishedAt: "2026-06-28T12:00:00Z",
  _updatedAt: "2026-07-02T08:30:00Z",
  author: "Emmanuel Alanis",
};

describe("blog post page data loading", () => {
  beforeEach(() => {
    getPost.mockReset();
    getPost.mockResolvedValue(rawPost);
  });

  it("generateMetadata and the page body read through the same loader", async () => {
    const metadata = await generateMetadata({ params });
    render(await BlogPostPage({ params }));

    expect(getPost).toHaveBeenCalledTimes(2);
    expect(getPost).toHaveBeenNthCalledWith(1, "my-post");
    expect(getPost).toHaveBeenNthCalledWith(2, "my-post");
    // The locale layout's "%s | Alanis Dev" template adds the only suffix
    expect(metadata.title).toBe("My post");
    expect(metadata.description).toBe("A short description");
  });

  it("points the English OG image at the unprefixed URL", async () => {
    const metadata = await generateMetadata({ params });

    const expected = `${SITE_URL}/blog/my-post/opengraph-image`;
    expect(metadata.openGraph?.images).toMatchObject([{ url: expected }]);
    expect(metadata.twitter?.images).toEqual([expected]);
    expect(metadata.openGraph?.url).toBe(`${SITE_URL}/blog/my-post`);
  });

  it("points the Spanish OG image at the /es URL", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "my-post", locale: "es" }),
    });

    const expected = `${SITE_URL}/es/blog/my-post/opengraph-image`;
    expect(metadata.openGraph?.images).toMatchObject([{ url: expected }]);
    expect(metadata.twitter?.images).toEqual([expected]);
  });

  it("returns not-found metadata when the post does not exist", async () => {
    getPost.mockResolvedValue(null);

    await expect(generateMetadata({ params })).resolves.toMatchObject({
      title: "Post not found",
    });
  });

  // This route must stay free of loading.tsx (its own and its ancestors'): a
  // Suspense boundary above the page lets Next commit a 200 before notFound()
  // runs, and the missing post becomes a soft 404
  it("the page body answers a missing post with notFound()", async () => {
    getPost.mockResolvedValue(null);

    await expect(BlogPostPage({ params })).rejects.toThrow(
      "NEXT_HTTP_ERROR_FALLBACK;404",
    );
  });

  it.each([
    "src/app/[locale]/loading.tsx",
    "src/app/[locale]/blog/loading.tsx",
    "src/app/[locale]/blog/[slug]/loading.tsx",
  ])("has no Suspense boundary above the page from %s", (file) => {
    expect(existsSync(path.join(process.cwd(), file))).toBe(false);
  });
});

/**
 * Minimal reimplementation of `vercelStegaEncode` (see @vercel/stega dist),
 * which is how the draft-mode Sanity client tags every returned string.
 */
const STEGA_CHARS = ["\u200b", "\u200c", "\u200d", "\ufeff"];
function stegaEncode(value: string): string {
  const bytes = new TextEncoder().encode(
    JSON.stringify({ origin: "sanity.io", href: "/studio" }),
  );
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

async function renderPage(
  post: Record<string, unknown> | null,
  pageParams = params,
) {
  getPost.mockResolvedValue(post);
  const { container } = render(await BlogPostPage({ params: pageParams }));
  const jsonLd = [
    ...container.querySelectorAll('script[type="application/ld+json"]'),
  ]
    .map((script) => JSON.parse(script.textContent ?? "{}"))
    .find((data) => data["@type"] === "BlogPosting");
  return { container, jsonLd };
}

describe("blog post byline", () => {
  beforeEach(() => {
    getPost.mockReset();
  });

  it("shows 'date · Author' in the article header, like the index cards", async () => {
    await renderPage(rawPost);

    const byline = screen.getByTestId("post-byline");
    expect(byline).toHaveTextContent(
      "publishedOn June 28, 2026 · Emmanuel Alanis",
    );
  });

  it("shows the date alone when the post has no author", async () => {
    await renderPage({ ...rawPost, author: undefined });

    const byline = screen.getByTestId("post-byline");
    expect(byline).toHaveTextContent("publishedOn June 28, 2026");
    expect(byline.textContent).not.toContain("·");
  });

  it("treats an empty author name as no author", async () => {
    await renderPage({ ...rawPost, author: "" });

    expect(screen.getByTestId("post-byline").textContent).not.toContain("·");
  });

  it("shows the author alone when the post has no publish date", async () => {
    await renderPage({ ...rawPost, publishedAt: undefined });

    const byline = screen.getByTestId("post-byline");
    expect(byline).toHaveTextContent("Emmanuel Alanis");
    expect(byline.textContent).not.toContain("·");
    expect(byline.textContent).not.toContain("publishedOn");
  });

  it("renders no byline when there is neither a date nor an author", async () => {
    await renderPage({ ...rawPost, publishedAt: undefined, author: undefined });

    expect(screen.queryByTestId("post-byline")).not.toBeInTheDocument();
  });

  it("keeps the stega payload on the rendered name", async () => {
    const tagged = stegaEncode("Emmanuel Alanis");
    await renderPage({ ...rawPost, author: tagged });

    // Payload intact on screen: that is what makes the name click-to-edit
    expect(screen.getByTestId("post-byline").textContent).toContain(tagged);
  });
});

describe("blog post structured data", () => {
  const person = {
    "@type": "Person",
    "@id": PERSON_ID,
    name: "Emmanuel Alanis",
    url: SITE_URL,
  };

  beforeEach(() => {
    getPost.mockReset();
  });

  it("emits a BlogPosting tied to the site's Person", async () => {
    const { jsonLd } = await renderPage(rawPost);
    const url = `${SITE_URL}/blog/my-post`;

    expect(jsonLd).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "My post",
      description: "A short description",
      image: `${url}/opengraph-image`,
      url,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      datePublished: "2026-06-28T12:00:00.000Z",
      dateModified: "2026-07-02T08:30:00.000Z",
      inLanguage: "en",
      author: person,
      publisher: person,
    });
  });

  it("keeps the Person as author whatever the CMS author field says", async () => {
    for (const author of [undefined, "", "Alanis Dev"]) {
      const { jsonLd } = await renderPage({ ...rawPost, author });

      expect(jsonLd.author).toEqual(person);
    }
  });

  it("uses the cover image when the post has one", async () => {
    const { jsonLd } = await renderPage({
      ...rawPost,
      mainImage: { _type: "image", asset: { _ref: "image-1", _type: "ref" } },
    });

    expect(jsonLd.image).toBe("/mock-image.jpg");
  });

  it("claims no dates for a post without a publish date", async () => {
    const { jsonLd } = await renderPage({ ...rawPost, publishedAt: undefined });

    expect(jsonLd).not.toHaveProperty("datePublished");
    expect(jsonLd).not.toHaveProperty("dateModified");
  });

  it("uses the /es URLs and language on the Spanish route", async () => {
    const { jsonLd } = await renderPage(
      {
        ...rawPost,
        title: [...rawPost.title, { _key: "es", value: "Mi post" }],
        body: [...rawPost.body, { _key: "es", value: [] }],
      },
      Promise.resolve({ slug: "my-post", locale: "es" }),
    );
    const url = `${SITE_URL}/es/blog/my-post`;

    expect(jsonLd).toMatchObject({
      headline: "Mi post",
      url,
      image: `${url}/opengraph-image`,
      mainEntityOfPage: { "@id": url },
      inLanguage: "es",
      author: person,
    });
  });

  it("does not label an untranslated post with the route language", async () => {
    const { jsonLd } = await renderPage(
      rawPost,
      Promise.resolve({ slug: "my-post", locale: "es" }),
    );

    expect(jsonLd.headline).toBe("My post");
    expect(jsonLd).not.toHaveProperty("inLanguage");
  });

  it("strips the stega payload from every CMS value", async () => {
    const { jsonLd } = await renderPage({
      ...rawPost,
      title: [{ _key: "en", value: stegaEncode("My post") }],
      smallDescription: [{ _key: "en", value: stegaEncode("A description") }],
      publishedAt: stegaEncode("2026-06-28T12:00:00Z"),
    });

    expect(jsonLd.headline).toBe("My post");
    expect(jsonLd.description).toBe("A description");
    expect(jsonLd.datePublished).toBe("2026-06-28T12:00:00.000Z");
  });

  it("emits breadcrumbs with the canonical URLs", async () => {
    const { container } = await renderPage(rawPost);
    const breadcrumbs = [
      ...container.querySelectorAll('script[type="application/ld+json"]'),
    ]
      .map((script) => JSON.parse(script.textContent ?? "{}"))
      .find((data) => data["@type"] === "BreadcrumbList");

    expect(
      breadcrumbs.itemListElement.map((entry: { item: string }) => entry.item),
    ).toEqual([SITE_URL, `${SITE_URL}/blog`, `${SITE_URL}/blog/my-post`]);
  });
});
