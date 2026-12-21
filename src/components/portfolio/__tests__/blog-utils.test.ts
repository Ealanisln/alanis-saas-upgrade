import { describe, expect, it } from "vitest";
import {
  formatDate,
  localizePortfolioPost,
  readMinutes,
  type PortfolioPost,
} from "../blog-utils";

/**
 * Minimal reimplementation of `vercelStegaEncode` (see @vercel/stega dist),
 * which is how the draft-mode Sanity client tags every returned string.
 * Kept local so the tests do not depend on a transitive package.
 */
const STEGA_CHARS = ["​", "‌", "‍", "﻿"];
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

describe("formatDate", () => {
  it("formats English dates as 'Mon D, YYYY'", () => {
    expect(formatDate("2026-06-28T12:00:00Z", "en")).toBe("Jun 28, 2026");
  });

  it("formats Spanish dates in es-MX order", () => {
    // es-MX renders "28 jun 2026" (day month year, lowercase month)
    const result = formatDate("2026-06-28T12:00:00Z", "es");
    expect(result).toMatch(/28/);
    expect(result.toLowerCase()).toMatch(/jun/);
    expect(result).toMatch(/2026/);
  });

  it("returns empty string for undefined input", () => {
    expect(formatDate(undefined, "en")).toBe("");
  });

  it("formats a stega-tagged date instead of blanking it in preview", () => {
    // Without stegaClean this parses as Invalid Date and returns ""
    expect(formatDate(stegaEncode("2026-06-28T12:00:00Z"), "en")).toBe(
      "Jun 28, 2026",
    );
  });

  it("still returns empty string for a stega-tagged malformed date", () => {
    expect(formatDate(stegaEncode("not-a-date"), "en")).toBe("");
  });
});

describe("readMinutes", () => {
  it("estimates at ~200 words per minute", () => {
    expect(readMinutes(600)).toBe(3);
  });

  it("returns at least 1 minute for short bodies", () => {
    expect(readMinutes(4)).toBe(1);
  });

  it("returns 1 minute when the count is missing or zero", () => {
    // GROQ yields null when a post has no body at all
    expect(readMinutes(undefined)).toBe(1);
    expect(readMinutes(null)).toBe(1);
    expect(readMinutes(0)).toBe(1);
  });

  it("rounds to the nearest minute", () => {
    expect(readMinutes(500)).toBe(3); // 2.5 rounds up
    expect(readMinutes(499)).toBe(2);
  });

  it("never reports NaN or a negative time for a malformed count", () => {
    expect(readMinutes(Number.NaN)).toBe(1);
    expect(readMinutes(-50)).toBe(1);
    expect(readMinutes("600" as unknown as number)).toBe(1);
  });
});

describe("localizePortfolioPost", () => {
  const post: PortfolioPost = {
    _id: "post-1",
    _createdAt: "2026-01-01T12:00:00Z",
    title: [
      { _key: "en", value: "English title" },
      { _key: "es", value: "Título en español" },
    ],
    slug: { current: "my-post" },
    smallDescription: [{ _key: "en", value: "English excerpt" }],
    publishedAt: "2026-06-28T12:00:00Z",
    categories: [[{ _key: "en", value: "DevOps" }]],
    wordCount: 400,
  };

  it("localizes title, excerpt and category for the requested locale", () => {
    const card = localizePortfolioPost(post, "es");
    expect(card.title).toBe("Título en español");
    // es missing → falls back to en
    expect(card.excerpt).toBe("English excerpt");
    expect(card.category).toBe("DevOps");
  });

  it("builds the post href from the slug", () => {
    expect(localizePortfolioPost(post, "en").href).toBe("/blog/my-post");
  });

  it("strips stega characters from the href so the URL stays routable", () => {
    const card = localizePortfolioPost(
      { ...post, slug: { current: stegaEncode("my-post") } },
      "en",
    );
    expect(card.href).toBe("/blog/my-post");
  });

  it("uses publishedAt for the date and computes read time", () => {
    const card = localizePortfolioPost(post, "en");
    expect(card.date).toBe("Jun 28, 2026");
    expect(card.minutes).toBe(2);
  });

  it("falls back to _createdAt when publishedAt is missing", () => {
    const card = localizePortfolioPost(
      { ...post, publishedAt: undefined },
      "en",
    );
    expect(card.date).toBe("Jan 1, 2026");
  });

  it("handles missing fields without throwing", () => {
    const bare: PortfolioPost = {
      _id: "x",
      _createdAt: "2026-01-01T12:00:00Z",
    };
    const card = localizePortfolioPost(bare, "en");
    expect(card.title).toBe("Untitled");
    expect(card.excerpt).toBe("");
    expect(card.category).toBe("");
    expect(card.href).toBe("/blog/");
    expect(card.minutes).toBe(1);
  });
});
