// @vitest-environment node
// next.config.js loads next-intl/plugin, which resolves paths against the
// real filesystem and cannot run under the jsdom document URL
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import nextConfig from "../../next.config.js";

type HeaderRule = {
  source: string;
  headers: Array<{ key: string; value: string }>;
};

async function getRules(): Promise<HeaderRule[]> {
  return (await (
    nextConfig as unknown as { headers: () => Promise<HeaderRule[]> }
  ).headers()) as HeaderRule[];
}

/**
 * The headers a request for `pathname` actually receives.
 *
 * Mirrors Next's own resolution (server/lib/router-utils/resolve-routes.js):
 * every rule whose source matches is applied in config order, and a later
 * rule overwrites an earlier one that set the same key. Asserting on a single
 * rule in isolation would miss an override coming from another entry.
 */
async function resolveHeaders(
  pathname: string,
): Promise<Record<string, string>> {
  const resolved: Record<string, string> = {};
  for (const rule of await getRules()) {
    if (!getPathMatch(rule.source, { strict: true })(pathname)) continue;
    for (const { key, value } of rule.headers) resolved[key] = value;
  }
  return resolved;
}

function directive(csp: string, name: string): string {
  return (
    csp
      .split(";")
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith(`${name} `)) ?? ""
  );
}

describe("security headers", () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it("never sends 'unsafe-eval' outside development", async () => {
    process.env.NODE_ENV = "production";
    const csp = (await resolveHeaders("/"))["Content-Security-Policy"];
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("unsafe-eval");
  });

  it("allows 'unsafe-eval' in development so the visual-editing overlay can handshake", async () => {
    process.env.NODE_ENV = "development";
    const csp = (await resolveHeaders("/"))["Content-Security-Policy"];

    expect(csp).toContain("'unsafe-eval'");
  });

  describe("upgrade-insecure-requests", () => {
    const FLAG = "E2E_ALLOW_HTTP_ASSETS";
    const DEPLOYED = "VERCEL";
    const original = {
      [FLAG]: process.env[FLAG],
      [DEPLOYED]: process.env[DEPLOYED],
    };

    beforeEach(() => {
      delete process.env[DEPLOYED];
    });

    afterEach(() => {
      for (const [name, value] of Object.entries(original)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    });

    it("is sent by default", async () => {
      delete process.env[FLAG];
      for (const path of ["/", "/blog", "/es"]) {
        const csp = (await resolveHeaders(path))["Content-Security-Policy"];
        expect(csp, path).toContain("upgrade-insecure-requests");
      }
    });

    it("is dropped only when the e2e flag is exactly '1'", async () => {
      process.env[FLAG] = "1";
      for (const path of ["/", "/blog", "/es"]) {
        const csp = (await resolveHeaders(path))["Content-Security-Policy"];
        expect(csp, path).not.toContain("upgrade-insecure-requests");
      }

      process.env[FLAG] = "true";
      expect((await resolveHeaders("/"))["Content-Security-Policy"]).toContain(
        "upgrade-insecure-requests",
      );
    });

    it("is still sent on a Vercel build even with the e2e flag set", async () => {
      process.env[FLAG] = "1";
      process.env[DEPLOYED] = "1";
      for (const path of ["/", "/blog", "/es"]) {
        const csp = (await resolveHeaders(path))["Content-Security-Policy"];
        expect(csp, path).toContain("upgrade-insecure-requests");
      }
    });
  });

  it("covers the bare root, which a '/:path*' source would miss", async () => {
    const headers = await resolveHeaders("/");

    expect(headers["Strict-Transport-Security"]).toContain("max-age=");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Content-Security-Policy"]).toContain("default-src 'self'");
  });

  // Value: protects=no response advertises the framework (X-Powered-By) or
  //   carries the deprecated X-XSS-Protection header, on any kind of route;
  //   fails_when=poweredByHeader is dropped or flipped, the next-intl wrapper
  //   stops passing it through, or a header rule re-adds X-XSS-Protection;
  //   why_new=no test read poweredByHeader or asserted a header's absence;
  //   seam=none; no_claim=the headers a running server or the Vercel edge
  //   actually sends (config object only; unit)
  it("neither advertises the framework nor sends the deprecated XSS header", async () => {
    expect(
      (nextConfig as unknown as { poweredByHeader?: boolean }).poweredByHeader,
    ).toBe(false);

    for (const path of [
      "/",
      "/es/blog/some-post",
      "/studio",
      "/api/revalidate",
    ]) {
      const keys = Object.keys(await resolveHeaders(path)).map((key) =>
        key.toLowerCase(),
      );
      expect(keys, path).not.toContain("x-xss-protection");
      expect(keys, path).not.toContain("x-powered-by");
    }
  });

  describe("framing", () => {
    // Everything the Studio's Presentation tool loads in its preview iframe:
    // the home page (its default initial URL), the blog in both locales, and
    // the draft-mode entry point it navigates the iframe through first
    const framable = [
      "/",
      "/es",
      "/blog",
      "/blog/some-post",
      "/es/blog",
      "/es/blog/some-post",
      "/api/draft-mode/enable",
    ];

    const notFramable = [
      "/blog-archive",
      "/studio",
      "/studio/presentation",
      "/studio/structure/post",
      "/about",
      "/es/contact",
      "/blogger",
      "/es/blogger",
      "/esp",
      "/some/unknown/page",
      "/api/revalidate",
      "/api/draft-mode/disable",
    ];

    it.each(framable)("lets the site frame %s", async (pathname) => {
      process.env.NODE_ENV = "production";
      const headers = await resolveHeaders(pathname);

      // The two must agree or the Presentation preview iframe is blocked
      expect(
        directive(headers["Content-Security-Policy"], "frame-ancestors"),
      ).toBe("frame-ancestors 'self'");
      expect(headers["X-Frame-Options"]).toBe("SAMEORIGIN");
    });

    it.each(notFramable)("refuses all framing of %s", async (pathname) => {
      process.env.NODE_ENV = "production";
      const headers = await resolveHeaders(pathname);

      expect(
        directive(headers["Content-Security-Policy"], "frame-ancestors"),
      ).toBe("frame-ancestors 'none'");
      expect(headers["X-Frame-Options"]).toBe("DENY");
    });

    it("changes nothing but the framing directive on framable routes", async () => {
      process.env.NODE_ENV = "production";
      const home = await resolveHeaders("/");
      const other = await resolveHeaders("/some/unknown/page");

      // The override replaces the whole CSP header, so it must carry every
      // other directive along or framable routes silently lose protection
      expect(
        home["Content-Security-Policy"].replace(
          "frame-ancestors 'self'",
          "frame-ancestors 'none'",
        ),
      ).toBe(other["Content-Security-Policy"]);
      expect({
        ...home,
        "Content-Security-Policy": "",
        "X-Frame-Options": "",
      }).toEqual({
        ...other,
        "Content-Security-Policy": "",
        "X-Frame-Options": "",
      });
    });

    it("keeps the dev-only 'unsafe-eval' on framable routes too", async () => {
      process.env.NODE_ENV = "development";
      const headers = await resolveHeaders("/blog/some-post");

      expect(headers["Content-Security-Policy"]).toContain("'unsafe-eval'");
    });
  });

  describe("studio", () => {
    it("loads scripts from the Presentation bridge host only", async () => {
      const csp = (await resolveHeaders("/studio/presentation"))[
        "Content-Security-Policy"
      ];
      const scriptSrc = directive(csp, "script-src").split(" ");

      // bridge.js — without it visual editing breaks silently
      expect(scriptSrc).toContain("https://core.sanity-cdn.com");
      // The apex is the auto-update module CDN. The embedded Studio is
      // bundled from the lockfile and must never execute code from it.
      expect(scriptSrc).not.toContain("https://sanity-cdn.com");
    });

    it("still lets the Studio reach the hosts it fetches from", async () => {
      const csp = (await resolveHeaders("/studio"))["Content-Security-Policy"];
      const connectSrc = directive(csp, "connect-src").split(" ");

      expect(connectSrc).toContain("https://core.sanity-cdn.com");
      // Version-check JSON only (see next.config.js) — fetched, never executed
      expect(connectSrc).toContain("https://sanity-cdn.com");
      expect(directive(csp, "font-src")).toContain(
        "https://design-system-static.sanity.io",
      );
    });
  });
});
