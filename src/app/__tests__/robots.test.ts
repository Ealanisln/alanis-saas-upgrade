import { describe, expect, it, vi } from "vitest";
import robots, { NAMED_CRAWLERS } from "../robots";

vi.mock("@/config/site", () => ({ SITE_URL: "https://www.alanis.dev" }));

const EXPECTED_CRAWLERS = [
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
];

function rulesList() {
  const { rules } = robots();
  return Array.isArray(rules) ? rules : [rules];
}

describe("robots", () => {
  it("points the sitemap and host at the canonical www origin", () => {
    const result = robots();

    expect(result.sitemap).toBe("https://www.alanis.dev/sitemap.xml");
    expect(result.host).toBe("https://www.alanis.dev");
  });

  it("keeps every crawler allowed through the wildcard group", () => {
    const wildcard = rulesList().find((rule) => rule.userAgent === "*");

    expect(wildcard?.allow).toBe("/");
  });

  it("names every search and AI crawler in its own group", () => {
    expect([...NAMED_CRAWLERS]).toEqual(EXPECTED_CRAWLERS);

    const named = rulesList().map((rule) => rule.userAgent);
    for (const crawler of EXPECTED_CRAWLERS) {
      expect(named).toContain(crawler);
    }
    expect(rulesList()).toHaveLength(EXPECTED_CRAWLERS.length + 1);
  });

  it("repeats the same allow and disallow rules in every group", () => {
    // A crawler that matches a named group ignores the * group entirely, so
    // a disallow missing from a named group would be an accidental allow
    for (const rule of rulesList()) {
      expect(rule.allow).toBe("/");
      expect(rule.disallow).toEqual([
        "/private/",
        "/admin/",
        "/studio",
        "/api/",
      ]);
    }
  });

  it("covers both /studio and /studio/ with a slash-less prefix", () => {
    // robots.txt rules are prefix matches: "/studio/" would leave the bare
    // /studio URL crawlable
    for (const rule of rulesList()) {
      const disallow = rule.disallow as string[];
      for (const path of ["/studio", "/studio/", "/studio/structure"]) {
        expect(disallow.some((prefix) => path.startsWith(prefix))).toBe(true);
      }
    }
  });
});
