// @vitest-environment node
// next.config.js loads next-intl/plugin, which resolves paths against the
// real filesystem and cannot run under the jsdom document URL
import { describe, it, expect, afterEach } from "vitest";
import nextConfig from "../../next.config.js";

type HeaderRule = {
  source: string;
  headers: Array<{ key: string; value: string }>;
};

async function getRule(source: string): Promise<HeaderRule> {
  const rules = (await (
    nextConfig as unknown as { headers: () => Promise<HeaderRule[]> }
  ).headers()) as HeaderRule[];
  const rule = rules.find((entry) => entry.source === source);
  if (!rule) throw new Error(`No header rule for ${source}`);
  return rule;
}

function headerValue(rule: HeaderRule, key: string): string {
  return rule.headers.find((header) => header.key === key)?.value ?? "";
}

describe("security headers", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it("never sends 'unsafe-eval' outside development", async () => {
    process.env.NODE_ENV = "production";
    const rule = await getRule("/:path*");

    const csp = headerValue(rule, "Content-Security-Policy");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows 'unsafe-eval' in development so the visual-editing overlay can handshake", async () => {
    process.env.NODE_ENV = "development";
    const rule = await getRule("/:path*");

    expect(headerValue(rule, "Content-Security-Policy")).toContain(
      "'unsafe-eval'",
    );
  });

  it("permits same-origin framing in both CSP and the legacy header", async () => {
    process.env.NODE_ENV = "production";
    const rule = await getRule("/:path*");

    // The two must agree or the Presentation preview iframe is blocked
    expect(headerValue(rule, "Content-Security-Policy")).toContain(
      "frame-ancestors 'self'",
    );
    expect(headerValue(rule, "X-Frame-Options")).toBe("SAMEORIGIN");
  });

  it("grants the studio the sanity-cdn hosts the Presentation bridge needs", async () => {
    const csp = headerValue(
      await getRule("/studio/:path*"),
      "Content-Security-Policy",
    );

    // A CSP host never implicitly covers its own apex, so both are required
    expect(csp).toContain("https://core.sanity-cdn.com");
    expect(csp).toContain("https://sanity-cdn.com");
    expect(csp).toContain("https://design-system-static.sanity.io");
  });
});
