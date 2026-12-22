import { describe, expect, it } from "vitest";
import { PORTFOLIO_CONTACT } from "@/config/contact";
import { SITE_URL } from "@/config/site";
import enHome from "../../../messages/en/home.json";
import enPortfolio from "../../../messages/en/portfolio.json";
import esHome from "../../../messages/es/home.json";
import esPortfolio from "../../../messages/es/portfolio.json";
import {
  PERSON_ID,
  WEBSITE_ID,
  buildBlog,
  buildBlogPosting,
  buildBreadcrumbList,
  buildHomeGraph,
  buildPerson,
  buildPersonReference,
  buildProfilePage,
  buildWebSite,
  getProfileCopy,
  serializeJsonLd,
} from "../structured-data";

const LOCALES = ["en", "es"] as const;

/** Fails on any null, undefined, empty string or empty array, at any depth */
function expectNoEmptyValues(value: unknown, path = "$"): void {
  expect(value, `${path} is null/undefined`).not.toBeNull();
  expect(value, `${path} is null/undefined`).not.toBeUndefined();
  if (typeof value === "string") {
    expect(value.trim(), `${path} is an empty string`).not.toBe("");
  } else if (Array.isArray(value)) {
    expect(value.length, `${path} is an empty array`).toBeGreaterThan(0);
    value.forEach((item, index) =>
      expectNoEmptyValues(item, `${path}[${index}]`),
    );
  } else if (typeof value === "object") {
    for (const [key, child] of Object.entries(value as object)) {
      expectNoEmptyValues(child, `${path}.${key}`);
    }
  }
}

/** Serializable, loss-free through JSON, and free of empty values */
function expectCleanJson(data: unknown): void {
  expect(JSON.parse(JSON.stringify(data))).toEqual(data);
  expectNoEmptyValues(data);
}

/** Every string under a `url`, `item` or `@id` key, at any depth */
function collectUrls(value: unknown, urls: string[] = []): string[] {
  if (Array.isArray(value)) {
    value.forEach((item) => collectUrls(item, urls));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (["url", "item", "@id"].includes(key) && typeof child === "string") {
        urls.push(child);
      }
      collectUrls(child, urls);
    }
  }
  return urls;
}

describe("entity ids", () => {
  it("are fragment ids on the site origin", () => {
    expect(PERSON_ID).toBe(`${SITE_URL}/#person`);
    expect(WEBSITE_ID).toBe(`${SITE_URL}/#website`);
  });
});

describe("serializeJsonLd", () => {
  it("escapes < so a value cannot close the script element", () => {
    const html = serializeJsonLd({ name: "</script><script>alert(1)" });

    expect(html).not.toContain("<");
    expect(JSON.parse(html)).toEqual({ name: "</script><script>alert(1)" });
  });

  it("also escapes >, & and the JS line separators", () => {
    const value = "a > b && c \u2028\u2029 <!-- x -->";
    const html = serializeJsonLd({ value });

    expect(html).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(html)).toEqual({ value });
  });
});

describe("buildPerson", () => {
  it.each(LOCALES)("is clean JSON for %s", (locale) => {
    expectCleanJson(buildPerson(locale));
  });

  it("uses the same @id, name, url, email and sameAs in both locales", () => {
    const en = buildPerson("en");
    const es = buildPerson("es");

    for (const person of [en, es]) {
      expect(person["@type"]).toBe("Person");
      expect(person["@id"]).toBe(PERSON_ID);
      expect(person.url).toBe(SITE_URL);
      expect(person.email).toBe(PORTFOLIO_CONTACT.email);
      expect(person.sameAs).toEqual([
        PORTFOLIO_CONTACT.github,
        PORTFOLIO_CONTACT.linkedin,
      ]);
    }
    expect(en.name).toBe(enHome.jsonLd.name);
    expect(es.name).toBe(esHome.jsonLd.name);
    expect(en.name).toBe(es.name);
  });

  it("takes the job title and description from the locale's copy", () => {
    expect(buildPerson("en").jobTitle).toBe(enHome.jsonLd.jobTitle);
    expect(buildPerson("es").jobTitle).toBe(esHome.jsonLd.jobTitle);
    expect(buildPerson("en").description).toBe(enHome.meta.description);
    expect(buildPerson("es").description).toBe(esHome.meta.description);
  });

  it("builds knowsAbout from every skill item, without duplicates", () => {
    for (const [locale, portfolio] of [
      ["en", enPortfolio],
      ["es", esPortfolio],
    ] as const) {
      const expected = [
        ...new Set(portfolio.skills.groups.flatMap((group) => group.items)),
      ];
      expect(buildPerson(locale).knowsAbout).toEqual(expected);
    }
  });

  it("reads the city from the footer copy", () => {
    expect(enPortfolio.footer.copy).toContain("Mexico City");
    expect(buildPerson("en").address).toEqual({
      "@type": "PostalAddress",
      addressLocality: "Mexico City",
      addressCountry: "MX",
    });
    expect(buildPerson("es").address).toMatchObject({
      addressLocality: "Ciudad de México",
    });
  });

  it("omits the address when the footer no longer states a city", () => {
    const copy = getProfileCopy("en");
    const person = buildPerson("en", {
      ...copy,
      portfolio: { ...copy.portfolio, footer: { copy: "© Emmanuel Alanis" } },
    });

    expect(person).not.toHaveProperty("address");
  });

  it("lists the organizations of the experience entries still running", () => {
    expect(buildPerson("en").worksFor).toEqual([
      {
        "@type": "Organization",
        name: "DXN",
        description: "Mexican SOFOM (consumer lending fintech)",
      },
      {
        "@type": "Organization",
        name: "Vetify",
        description: "B2B SaaS for veterinary clinics",
      },
      {
        "@type": "Organization",
        name: "Ready Set Group",
        description: "US client, SF Bay Area",
      },
    ]);
    expect(
      (buildPerson("es").worksFor as { name: string }[]).map((org) => org.name),
    ).toEqual(["DXN", "Vetify", "Ready Set Group"]);
  });

  it("leaves out experience entries that have an end year", () => {
    const copy = getProfileCopy("en");
    const person = buildPerson("en", {
      ...copy,
      portfolio: {
        ...copy.portfolio,
        experience: {
          past: { dates: "Jan 2020 — Dec 2023", org: "Old Co — agency" },
          yearOnly: { dates: "2019", org: "Older Co" },
          current: { dates: "Jan 2024 — Present", org: "New Co" },
        },
      },
    });

    expect(person.worksFor).toEqual([
      { "@type": "Organization", name: "New Co" },
    ]);
  });

  it("omits worksFor when no experience entry is current", () => {
    const copy = getProfileCopy("en");
    const person = buildPerson("en", {
      ...copy,
      portfolio: { ...copy.portfolio, experience: { title: "Experience" } },
    });

    expect(person).not.toHaveProperty("worksFor");
  });

  it("claims nothing the copy does not state", () => {
    for (const locale of LOCALES) {
      const person = buildPerson(locale);
      for (const key of [
        "image",
        "alternateName",
        "knowsLanguage",
        "alumniOf",
        "nationality",
        "telephone",
      ]) {
        expect(person).not.toHaveProperty(key);
      }
      expect(person.address).not.toHaveProperty("streetAddress");
    }
  });
});

describe("buildPersonReference", () => {
  it("points at the Person @id with name and url, in both locales", () => {
    const expected = {
      "@type": "Person",
      "@id": PERSON_ID,
      name: enHome.jsonLd.name,
      url: SITE_URL,
    };

    expect(buildPersonReference("en")).toEqual(expected);
    expect(buildPersonReference("es")).toEqual(expected);
  });
});

describe("buildWebSite", () => {
  it.each(LOCALES)("is clean JSON for %s", (locale) => {
    expectCleanJson(buildWebSite(locale));
  });

  it("has one @id and url for both locales and links to the Person", () => {
    for (const locale of LOCALES) {
      expect(buildWebSite(locale)).toMatchObject({
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        url: SITE_URL,
        name: "Alanis Dev",
        alternateName: new URL(SITE_URL).hostname.replace(/^www\./, ""),
        inLanguage: locale,
        publisher: { "@id": PERSON_ID },
        author: { "@id": PERSON_ID },
      });
    }
  });
});

describe("buildProfilePage", () => {
  it.each(LOCALES)("is clean JSON for %s", (locale) => {
    expectCleanJson(buildProfilePage(locale));
  });

  it.each([
    ["en", SITE_URL, `${SITE_URL}/#profilepage`],
    ["es", `${SITE_URL}/es`, `${SITE_URL}/es#profilepage`],
  ] as const)("uses the canonical URL for %s", (locale, url, id) => {
    expect(buildProfilePage(locale)).toMatchObject({
      "@type": "ProfilePage",
      "@id": id,
      url,
      inLanguage: locale,
      isPartOf: { "@id": WEBSITE_ID },
    });
  });

  // Google's ProfilePage docs require mainEntity.name; a bare @id reference
  // to a sibling node is not documented as accepted, so the Person is inline
  it.each(LOCALES)("nests the full Person as mainEntity for %s", (locale) => {
    const page = buildProfilePage(locale);

    expect(page.mainEntity).toEqual(buildPerson(locale));
    expect(page.mainEntity).toMatchObject({
      "@type": "Person",
      "@id": PERSON_ID,
      name: "Emmanuel Alanis",
    });
  });

  it("does not claim dates that have no source", () => {
    const page = buildProfilePage("en");

    expect(page).not.toHaveProperty("dateModified");
    expect(page).not.toHaveProperty("dateCreated");
  });
});

describe("buildHomeGraph", () => {
  it.each(LOCALES)("is clean JSON for %s", (locale) => {
    expectCleanJson(buildHomeGraph(locale));
  });

  it.each(LOCALES)(
    "holds WebSite and a ProfilePage that carries the Person for %s",
    (locale) => {
      const graph = buildHomeGraph(locale);

      expect(graph["@context"]).toBe("https://schema.org");
      expect(graph["@graph"]).toEqual([
        buildWebSite(locale),
        buildProfilePage(locale),
      ]);
    },
  );

  it.each(LOCALES)("defines the Person exactly once for %s", (locale) => {
    const json = JSON.stringify(buildHomeGraph(locale));

    expect(json.match(/"@type":"Person"/g)).toHaveLength(1);
  });

  it("keeps the entity @ids identical across locales", () => {
    const ids = (locale: "en" | "es") => {
      const [website, profilePage] = buildHomeGraph(locale)["@graph"];
      const person = profilePage.mainEntity as { "@id": string };
      return { WebSite: website["@id"], Person: person["@id"] };
    };

    const en = ids("en");
    const es = ids("es");
    expect(en.Person).toBe(es.Person);
    expect(en.WebSite).toBe(es.WebSite);
    expect(en.Person).toBe(PERSON_ID);
  });
});

describe("buildBlog", () => {
  const posts = [
    {
      slug: "dated",
      headline: "Dated post",
      publishedAt: "2026-06-28T12:00:00Z",
      updatedAt: "2026-07-02T08:30:00Z",
      inRequestedLanguage: true,
    },
    {
      slug: "undated",
      headline: "Undated post",
      publishedAt: null,
      updatedAt: "2026-07-02T08:30:00Z",
      inRequestedLanguage: true,
    },
    {
      slug: "fallback",
      headline: "Publicación sin traducir",
      publishedAt: "2026-05-01",
      inRequestedLanguage: false,
    },
    { slug: "", headline: "No slug", inRequestedLanguage: true },
  ];
  const input = (locale: "en" | "es") => ({
    locale,
    name: "Blog",
    description: "Articles",
    posts,
  });

  it.each(LOCALES)("is clean JSON for %s", (locale) => {
    expectCleanJson(buildBlog(input(locale)));
  });

  it.each([
    ["en", `${SITE_URL}/blog`],
    ["es", `${SITE_URL}/es/blog`],
  ] as const)("describes the %s blog", (locale, url) => {
    const blog = buildBlog(input(locale));

    expect(blog).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Blog",
      description: "Articles",
      url,
      inLanguage: locale,
      author: buildPersonReference(locale),
      publisher: buildPersonReference(locale),
    });
    // No Organization publisher, so no logo that could 404
    expect(JSON.stringify(blog)).not.toContain("logo");
  });

  it("uses the schema.org property name blogPost", () => {
    const blog = buildBlog(input("en"));

    expect(blog).toHaveProperty("blogPost");
    expect(blog).not.toHaveProperty("blogPosts");
  });

  it("emits dates only for posts that have a publish date", () => {
    const [dated, undated] = buildBlog(input("en")).blogPost as Record<
      string,
      unknown
    >[];

    expect(dated).toEqual({
      "@type": "BlogPosting",
      headline: "Dated post",
      url: `${SITE_URL}/blog/dated`,
      datePublished: "2026-06-28T12:00:00.000Z",
      dateModified: "2026-07-02T08:30:00.000Z",
      inLanguage: "en",
      author: buildPersonReference("en"),
    });
    expect(undated).not.toHaveProperty("datePublished");
    expect(undated).not.toHaveProperty("dateModified");
  });

  it("does not label a fallback translation with the route language", () => {
    const fallback = (
      buildBlog(input("en")).blogPost as Record<string, unknown>[]
    )[2];

    expect(fallback.headline).toBe("Publicación sin traducir");
    expect(fallback).not.toHaveProperty("inLanguage");
  });

  it("skips posts without a slug, which have no URL", () => {
    const items = buildBlog(input("es")).blogPost as { url: string }[];

    expect(items.map((item) => item.url)).toEqual([
      `${SITE_URL}/es/blog/dated`,
      `${SITE_URL}/es/blog/undated`,
      `${SITE_URL}/es/blog/fallback`,
    ]);
  });

  it("omits blogPost when there are no posts", () => {
    expect(buildBlog({ ...input("en"), posts: [] })).not.toHaveProperty(
      "blogPost",
    );
  });
});

describe("buildBlogPosting", () => {
  const base = {
    slug: "my-post",
    headline: "My post",
    description: "A short description",
    coverImageUrl: "https://cdn.sanity.io/images/p/d/cover.jpg?w=1200&h=630",
    publishedAt: "2026-06-28T12:00:00Z",
    updatedAt: "2026-07-02T08:30:00Z",
    inRequestedLanguage: true,
  };

  it.each(LOCALES)("is clean JSON for %s", (locale) => {
    expectCleanJson(buildBlogPosting({ ...base, locale }));
  });

  it.each([
    ["en", `${SITE_URL}/blog/my-post`],
    ["es", `${SITE_URL}/es/blog/my-post`],
  ] as const)("builds the full posting for %s", (locale, url) => {
    expect(buildBlogPosting({ ...base, locale })).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "My post",
      description: "A short description",
      image: base.coverImageUrl,
      url,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      datePublished: "2026-06-28T12:00:00.000Z",
      dateModified: "2026-07-02T08:30:00.000Z",
      inLanguage: locale,
      author: buildPersonReference(locale),
      publisher: buildPersonReference(locale),
    });
  });

  it.each([
    ["en", `${SITE_URL}/blog/my-post/opengraph-image`],
    ["es", `${SITE_URL}/es/blog/my-post/opengraph-image`],
  ] as const)(
    "falls back to the post's own OG image without a cover (%s)",
    (locale, image) => {
      const posting = buildBlogPosting({
        ...base,
        locale,
        coverImageUrl: undefined,
      });

      expect(posting.image).toBe(image);
      expectCleanJson(posting);
    },
  );

  it("omits both dates when the post has no publish date", () => {
    for (const publishedAt of [undefined, null, "", "not a date"]) {
      const posting = buildBlogPosting({ ...base, locale: "en", publishedAt });

      expect(posting).not.toHaveProperty("datePublished");
      expect(posting).not.toHaveProperty("dateModified");
      expectCleanJson(posting);
    }
  });

  it("uses the publish date as dateModified when there is no later edit", () => {
    const published = "2026-06-28T12:00:00.000Z";

    for (const updatedAt of [undefined, null, "2026-06-01T00:00:00Z"]) {
      expect(
        buildBlogPosting({ ...base, locale: "en", updatedAt }).dateModified,
      ).toBe(published);
    }
  });

  it("omits the description when the post has none", () => {
    expect(
      buildBlogPosting({ ...base, locale: "en", description: "" }),
    ).not.toHaveProperty("description");
  });

  it("omits inLanguage for a post shown through a fallback translation", () => {
    expect(
      buildBlogPosting({ ...base, locale: "en", inRequestedLanguage: false }),
    ).not.toHaveProperty("inLanguage");
  });
});

describe("buildBreadcrumbList", () => {
  it("numbers the items in order", () => {
    const list = buildBreadcrumbList([
      { name: "Home", url: SITE_URL },
      { name: "Blog", url: `${SITE_URL}/blog` },
    ]);

    expect(list).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        {
          "@type": "ListItem",
          position: 2,
          name: "Blog",
          item: `${SITE_URL}/blog`,
        },
      ],
    });
    expectCleanJson(list);
  });
});

describe("URLs", () => {
  it("are absolute, on the site origin, with no /en and no trailing slash", () => {
    const urls = LOCALES.flatMap((locale) =>
      collectUrls([
        buildHomeGraph(locale),
        buildBlog({
          locale,
          name: "Blog",
          description: "Articles",
          posts: [
            { slug: "a", headline: "A", inRequestedLanguage: true },
            { slug: "b", headline: "B", inRequestedLanguage: true },
          ],
        }),
        buildBlogPosting({
          locale,
          slug: "a",
          headline: "A",
          inRequestedLanguage: true,
        }),
      ]),
    );

    expect(urls.length).toBeGreaterThan(20);
    for (const url of urls) {
      expect(url.startsWith(SITE_URL), url).toBe(true);
      expect(url, url).not.toMatch(/\/en(\/|$)/);
      expect(url, url).not.toMatch(/\/about(\/|$)/);
      // "/#person" is a fragment on the origin, not a trailing-slash path
      expect(url.split("#")[0].replace(SITE_URL, ""), url).not.toMatch(/.\/$/);
    }
  });
});
