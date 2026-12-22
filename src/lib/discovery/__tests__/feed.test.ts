import { describe, it, expect, vi, beforeEach } from "vitest";
import enPortfolio from "../../../../messages/en/portfolio.json";
import esPortfolio from "../../../../messages/es/portfolio.json";
import { buildFeed, escapeXml, feedResponse } from "../feed";
import type { DiscoveryPost } from "../posts";

const mockSafeFetch = vi.fn();
vi.mock("@/sanity/lib/client", () => ({
  safeFetch: (query: string) => mockSafeFetch(query),
}));

const trickyTitle = `"Tom & Jerry's" <script> — migración`;

const posts: DiscoveryPost[] = [
  {
    id: "p2",
    title: trickyTitle,
    url: "https://www.alanis.dev/blog/tom-and-jerry",
    description: "Ampersands & <tags> with áccents",
    date: new Date("2026-06-28T12:00:00.000Z"),
    author: "Emmanuel Alanis",
  },
  {
    id: "p1",
    title: "Older post",
    url: "https://www.alanis.dev/blog/older",
    description: "",
    date: new Date("2026-05-30T08:30:00.000Z"),
    author: "Emmanuel Alanis",
  },
];

function parse(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  return doc;
}

describe("escapeXml", () => {
  it("escapes the five XML special characters", () => {
    expect(escapeXml(`<a href="x">Tom & Jerry's</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;",
    );
  });

  it("drops control characters that XML 1.0 forbids and keeps accents", () => {
    expect(escapeXml("a\u0000b\u000Bc\tñ")).toBe("abc\tñ");
  });
});

describe("buildFeed", () => {
  it("produces well-formed RSS 2.0 with an atom self link", () => {
    const xml = buildFeed("en", posts);
    const doc = parse(xml);

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    const rss = doc.documentElement;
    expect(rss.tagName).toBe("rss");
    expect(rss.getAttribute("version")).toBe("2.0");

    const self = doc.getElementsByTagName("atom:link")[0];
    expect(self.getAttribute("rel")).toBe("self");
    expect(self.getAttribute("type")).toBe("application/rss+xml");
    expect(self.getAttribute("href")).toBe("https://www.alanis.dev/feed.xml");
  });

  it("describes the channel from the portfolio copy", () => {
    const doc = parse(buildFeed("en", posts));
    const channel = doc.querySelector("channel")!;

    expect(channel.querySelector(":scope > title")!.textContent).toContain(
      enPortfolio.hero.name,
    );
    expect(channel.querySelector(":scope > description")!.textContent).toBe(
      enPortfolio.blog.intro,
    );
    expect(channel.querySelector(":scope > link")!.textContent).toBe(
      "https://www.alanis.dev/blog",
    );
    expect(channel.querySelector(":scope > language")!.textContent).toBe("en");
    expect(channel.querySelector(":scope > lastBuildDate")!.textContent).toBe(
      "Sun, 28 Jun 2026 12:00:00 GMT",
    );
  });

  it("round-trips titles with quotes, ampersands, angle brackets and accents", () => {
    const xml = buildFeed("en", posts);
    const item = parse(xml).querySelectorAll("item")[0];

    expect(xml).not.toContain("<script>");
    expect(item.querySelector("title")!.textContent).toBe(trickyTitle);
    expect(item.querySelector("description")!.textContent).toBe(
      "Ampersands & <tags> with áccents",
    );
  });

  it("emits link, permalink guid, pubDate and author per item", () => {
    const item = parse(buildFeed("en", posts)).querySelectorAll("item")[0];

    expect(item.querySelector("link")!.textContent).toBe(
      "https://www.alanis.dev/blog/tom-and-jerry",
    );
    const guid = item.querySelector("guid")!;
    expect(guid.textContent).toBe("https://www.alanis.dev/blog/tom-and-jerry");
    expect(guid.getAttribute("isPermaLink")).toBe("true");
    expect(item.querySelector("pubDate")!.textContent).toBe(
      "Sun, 28 Jun 2026 12:00:00 GMT",
    );
    expect(item.getElementsByTagName("dc:creator")[0].textContent).toBe(
      "Emmanuel Alanis",
    );
  });

  it("omits the description element when a post has none", () => {
    const item = parse(buildFeed("en", posts)).querySelectorAll("item")[1];

    expect(item.querySelector("description")).toBeNull();
  });

  it("uses the Spanish copy, language and self link for es", () => {
    const doc = parse(buildFeed("es", []));
    const channel = doc.querySelector("channel")!;

    expect(channel.querySelector(":scope > description")!.textContent).toBe(
      esPortfolio.blog.intro,
    );
    expect(channel.querySelector(":scope > language")!.textContent).toBe("es");
    expect(channel.querySelector(":scope > link")!.textContent).toBe(
      "https://www.alanis.dev/es/blog",
    );
    expect(doc.getElementsByTagName("atom:link")[0].getAttribute("href")).toBe(
      "https://www.alanis.dev/es/feed.xml",
    );
  });

  it("stays well-formed with no posts", () => {
    const doc = parse(buildFeed("en", []));

    expect(doc.querySelectorAll("item")).toHaveLength(0);
    expect(doc.querySelector("lastBuildDate")).toBeNull();
  });
});

describe("feedResponse", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("skips broken posts and never links to /en", async () => {
    mockSafeFetch.mockResolvedValue([
      {
        _id: "ok",
        _createdAt: "2026-06-01T10:00:00.000Z",
        publishedAt: "2026-06-28T12:00:00.000Z",
        slug: "good-post",
        title: [{ _key: "en", value: "Good post" }],
      },
      {
        _id: "no-slug",
        _createdAt: "2026-06-01T10:00:00.000Z",
        title: [{ _key: "en", value: "No slug" }],
      },
      {
        _id: "bad-date",
        _createdAt: "garbage",
        slug: "bad-date",
        title: [{ _key: "en", value: "Bad date" }],
      },
    ]);

    const response = await feedResponse("en");
    const xml = await response.text();
    const doc = parse(xml);

    expect(response.headers.get("content-type")).toBe(
      "application/rss+xml; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
    expect(doc.querySelectorAll("item")).toHaveLength(1);
    expect(doc.querySelector("item > link")!.textContent).toBe(
      "https://www.alanis.dev/blog/good-post",
    );
    expect(xml).not.toContain("/en/");
    expect(xml).not.toContain("Invalid Date");
  });

  it("serves an empty but valid feed when the fetch fails", async () => {
    mockSafeFetch.mockRejectedValue(new Error("Sanity is down"));

    const response = await feedResponse("es");

    expect(response.status).toBe(200);
    expect(parse(await response.text()).querySelectorAll("item")).toHaveLength(
      0,
    );
  });
});
