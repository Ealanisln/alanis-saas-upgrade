import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SITE_URL } from "@/config/site";
import { PERSON_ID } from "@/lib/structured-data";
import Blog from "../page";

const { safeFetch } = vi.hoisted(() => ({ safeFetch: vi.fn() }));

vi.mock("@/sanity/lib/client", () => ({ safeFetch }));

vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
}));

// The listing UI is covered by its own tests; only the JSON-LD matters here
vi.mock("@/components/Blog/Posts", () => ({ default: () => null }));
vi.mock("@/components/Common/Breadcrumb", () => ({ default: () => null }));

const post = (overrides: Record<string, unknown>) => ({
  _id: "post-1",
  _type: "post",
  _updatedAt: "2026-07-02T08:30:00Z",
  title: [
    { _key: "en", value: "English title" },
    { _key: "es", value: "Título en español" },
  ],
  body: [
    { _key: "en", value: [] },
    { _key: "es", value: [] },
  ],
  slug: { _type: "slug", current: "translated" },
  publishedAt: "2026-06-28T12:00:00Z",
  author: { _id: "author-1", name: "Alanis Dev" },
  ...overrides,
});

const posts = [
  post({}),
  post({
    _id: "post-2",
    slug: { _type: "slug", current: "undated" },
    publishedAt: null,
  }),
  post({
    _id: "post-3",
    slug: { _type: "slug", current: "solo-espanol" },
    title: [{ _key: "es", value: "Solo en español" }],
    body: [{ _key: "es", value: [] }],
  }),
];

async function renderBlog(locale: string) {
  const { container } = render(
    await Blog({ params: Promise.resolve({ locale }) }),
  );
  const scripts = [
    ...container.querySelectorAll('script[type="application/ld+json"]'),
  ];
  const data = scripts.map((script) => JSON.parse(script.textContent ?? "{}"));
  return {
    html: scripts.map((script) => script.innerHTML).join("\n"),
    blog: data.find((node) => node["@type"] === "Blog"),
    breadcrumbs: data.find((node) => node["@type"] === "BreadcrumbList"),
  };
}

describe("blog index structured data", () => {
  const person = {
    "@type": "Person",
    "@id": PERSON_ID,
    name: "Emmanuel Alanis",
    url: SITE_URL,
  };

  beforeEach(() => {
    safeFetch.mockReset();
    safeFetch.mockResolvedValue(posts);
  });

  it.each([
    ["en", `${SITE_URL}/blog`],
    ["es", `${SITE_URL}/es/blog`],
  ])(
    "describes the %s blog with the Person as publisher",
    async (locale, url) => {
      const { blog } = await renderBlog(locale);

      expect(blog).toMatchObject({
        "@type": "Blog",
        url,
        inLanguage: locale,
        author: person,
        publisher: person,
      });
      expect(blog.blogPost).toHaveLength(3);
      expect(blog.blogPost[0]).toEqual({
        "@type": "BlogPosting",
        headline: locale === "en" ? "English title" : "Título en español",
        url: `${url}/translated`,
        datePublished: "2026-06-28T12:00:00.000Z",
        dateModified: "2026-07-02T08:30:00.000Z",
        inLanguage: locale,
        author: person,
      });
    },
  );

  it("never emits null, a missing logo or the old author name", async () => {
    const { html, blog } = await renderBlog("en");

    expect(html).not.toContain("null");
    expect(html).not.toContain("logo");
    expect(html).not.toContain('"name":"Alanis Dev"');
    expect(blog.blogPost[1]).not.toHaveProperty("datePublished");
    expect(blog.blogPost[1]).not.toHaveProperty("dateModified");
  });

  it("does not label a Spanish-only post as English on the English route", async () => {
    const en = await renderBlog("en");
    const es = await renderBlog("es");

    expect(en.blog.blogPost[2].headline).toBe("Solo en español");
    expect(en.blog.blogPost[2]).not.toHaveProperty("inLanguage");
    expect(es.blog.blogPost[2].inLanguage).toBe("es");
  });

  it.each([
    ["en", [SITE_URL, `${SITE_URL}/blog`]],
    ["es", [`${SITE_URL}/es`, `${SITE_URL}/es/blog`]],
  ])("emits breadcrumbs with the canonical %s URLs", async (locale, urls) => {
    const { breadcrumbs } = await renderBlog(locale);

    expect(
      breadcrumbs.itemListElement.map((entry: { item: string }) => entry.item),
    ).toEqual(urls);
  });
});
