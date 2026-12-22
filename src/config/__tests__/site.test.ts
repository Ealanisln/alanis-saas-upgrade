import { afterEach, describe, expect, it, vi } from "vitest";

async function loadSite() {
  vi.resetModules();
  return import("../site");
}

describe("site origin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults to the www host, which is the one that serves 200", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const { SITE_URL, DEFAULT_SITE_URL } = await loadSite();

    expect(DEFAULT_SITE_URL).toBe("https://www.alanis.dev");
    expect(SITE_URL).toBe("https://www.alanis.dev");
  });

  it("lets NEXT_PUBLIC_SITE_URL override the origin", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://preview.example.com");
    const { SITE_URL } = await loadSite();

    expect(SITE_URL).toBe("https://preview.example.com");
  });

  it("strips a trailing slash so joined paths never contain //", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://preview.example.com/");
    const { SITE_URL } = await loadSite();

    expect(SITE_URL).toBe("https://preview.example.com");
  });

  it("feeds siteConfig.url from the same constant", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const { SITE_URL } = await loadSite();
    const { siteConfig } = await import("../i18n");

    expect(siteConfig.url).toBe(SITE_URL);
  });
});
