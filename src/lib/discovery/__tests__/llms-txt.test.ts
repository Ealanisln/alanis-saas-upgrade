import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PORTFOLIO_CONTACT } from "@/config/contact";
import enHome from "../../../../messages/en/home.json";
import enPortfolio from "../../../../messages/en/portfolio.json";
import esPortfolio from "../../../../messages/es/portfolio.json";
import { buildLlmsTxt, llmsTxtResponse } from "../llms-txt";
import type { DiscoveryPost } from "../posts";

const mockSafeFetch = vi.fn();
vi.mock("@/sanity/lib/client", () => ({
  safeFetch: (query: string) => mockSafeFetch(query),
}));

const posts: DiscoveryPost[] = [
  {
    id: "p1",
    title: "Zero-downtime [AWS] migrations",
    url: "https://www.alanis.dev/blog/zero-downtime",
    description: "A practical\nchecklist.",
    date: new Date("2026-06-28T12:00:00.000Z"),
    author: "Emmanuel Alanis",
  },
];

describe("buildLlmsTxt", () => {
  it("starts with an H1 carrying the verbatim name and role, then a blockquote", () => {
    const lines = buildLlmsTxt("en", []).split("\n");

    expect(lines[0]).toBe(`# ${enHome.meta.title}`);
    expect(lines[0]).toContain(enPortfolio.hero.name);
    expect(lines[0]).toContain(enPortfolio.hero.role);
    expect(lines[2]).toBe(`> ${enHome.meta.description}`);
  });

  it("carries the portfolio copy verbatim", () => {
    const text = buildLlmsTxt("en", []);

    expect(text).toContain(enPortfolio.hero.summary);
    expect(text).toContain(enPortfolio.about.p1);
    expect(text).toContain(enPortfolio.hero.badge);
    expect(text).toContain(enPortfolio.hero.badgeZone);
    expect(text).toContain(enPortfolio.contact.lead);
    for (const job of [
      enPortfolio.experience.job1,
      enPortfolio.experience.vetify,
      enPortfolio.experience.job2,
    ]) {
      expect(text).toContain(job.org);
      expect(text).toContain(job.dates);
      expect(text).toContain(job.desc);
    }
    for (const group of enPortfolio.skills.groups) {
      expect(text).toContain(`[${group.name}]`);
      expect(text).toContain(group.items.join(", "));
    }
    for (const project of [
      enPortfolio.projects.p1,
      enPortfolio.projects.vetify,
      enPortfolio.projects.p2,
      enPortfolio.projects.p3,
    ]) {
      expect(text).toContain(project.title);
      expect(text).toContain(project.desc);
    }
  });

  it("lists the contact links from PORTFOLIO_CONTACT", () => {
    const text = buildLlmsTxt("en", []);

    expect(text).toContain(`(mailto:${PORTFOLIO_CONTACT.email})`);
    expect(text).toContain(`(${PORTFOLIO_CONTACT.github})`);
    expect(text).toContain(`(${PORTFOLIO_CONTACT.linkedin})`);
  });

  it("only links to résumé files that exist in public/", () => {
    for (const locale of ["en", "es"] as const) {
      const match = buildLlmsTxt(locale, []).match(
        /https:\/\/www\.alanis\.dev(\/assets\/[^)]+\.pdf)/,
      );
      expect(match).not.toBeNull();
      expect(existsSync(path.join(process.cwd(), "public", match![1]))).toBe(
        true,
      );
    }
  });

  it("uses only H1 and H2 headings, and every H2 section is a link list", () => {
    const text = buildLlmsTxt("en", posts);
    const headings = text.split("\n").filter((line) => line.startsWith("#"));

    expect(headings.filter((line) => line.startsWith("# "))).toHaveLength(1);
    expect(headings.every((line) => /^#{1,2} /.test(line))).toBe(true);

    const sections = text.split(/^## .*$/m).slice(1);
    expect(sections.length).toBeGreaterThanOrEqual(5);
    for (const section of sections) {
      const body = section.split("\n").filter((line) => line.trim() !== "");
      expect(body.length).toBeGreaterThan(0);
      expect(body.every((line) => /^- \[.+\]\(\S+\)/.test(line))).toBe(true);
    }
  });

  it("differs between locales and links each one to the other", () => {
    const en = buildLlmsTxt("en", []);
    const es = buildLlmsTxt("es", []);

    expect(es).not.toBe(en);
    expect(es).toContain(esPortfolio.hero.role);
    expect(es).toContain(esPortfolio.about.p1);
    expect(en).not.toContain(esPortfolio.about.p1);
    expect(en).toContain("(https://www.alanis.dev/es/llms.txt)");
    expect(es).toContain("(https://www.alanis.dev/llms.txt)");
    expect(es).toContain("(https://www.alanis.dev/es#experience)");
    expect(en).toContain("(https://www.alanis.dev/#experience)");
  });

  it("lists posts in a Blog section with single-line, bracket-safe entries", () => {
    const text = buildLlmsTxt("en", posts);

    expect(text).toContain("## Blog");
    expect(text).toContain(
      "- [Zero-downtime \\[AWS\\] migrations](https://www.alanis.dev/blog/zero-downtime): A practical checklist.",
    );
    expect(text).toContain("(https://www.alanis.dev/feed.xml)");
  });

  it("omits the Blog section when there are no posts", () => {
    expect(buildLlmsTxt("en", [])).not.toContain("## Blog");
  });

  it("never emits an /en path", () => {
    expect(buildLlmsTxt("en", posts)).not.toContain("alanis.dev/en");
  });
});

describe("llmsTxtResponse", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("serves plain UTF-8 text with a shared cache lifetime", async () => {
    mockSafeFetch.mockResolvedValue([]);

    const response = await llmsTxtResponse("en");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toContain("s-maxage=3600");
  });

  it("survives a failed blog fetch by serving the profile without the Blog section", async () => {
    mockSafeFetch.mockRejectedValue(new Error("Sanity is down"));

    const response = await llmsTxtResponse("en");
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(text).toContain(`# ${enHome.meta.title}`);
    expect(text).not.toContain("## Blog");
  });

  it("includes fetched posts", async () => {
    mockSafeFetch.mockResolvedValue([
      {
        _id: "p1",
        _createdAt: "2026-06-01T10:00:00.000Z",
        slug: "my-post",
        title: [{ _key: "en", value: "My post" }],
      },
    ]);

    const text = await (await llmsTxtResponse("en")).text();

    expect(text).toContain("- [My post](https://www.alanis.dev/blog/my-post)");
  });
});
