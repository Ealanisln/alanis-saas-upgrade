import { describe, expect, it, vi } from "vitest";
import { SITE_URL } from "@/config/site";
import { generateMetadata as blogMetadata } from "../blog/(index)/page";
import { generateMetadata as layoutMetadata } from "../layout";
import { generateMetadata as homeMetadata } from "../page";

vi.mock("next-intl/server", () => ({
  getTranslations: async () =>
    Object.assign((key: string) => key, { raw: (key: string) => [key] }),
  getMessages: async () => ({}),
  setRequestLocale: () => {},
}));

// The layout imports the overlay bundle, which does not resolve under Vitest
// and is irrelevant to metadata
vi.mock("next-sanity/visual-editing", () => ({ VisualEditing: () => null }));

vi.mock("@/sanity/lib/client", () => ({
  safeFetch: async () => [],
  urlFor: () => ({ url: () => "/mock-image.jpg" }),
}));

const paramsFor = (locale: string) => ({ params: Promise.resolve({ locale }) });

const HREFLANGS = ["en", "es", "x-default"];

describe("home metadata", () => {
  it.each([
    ["en", SITE_URL],
    ["es", `${SITE_URL}/es`],
  ])("sets og:url and canonical to the 200 URL for %s", async (locale, url) => {
    const metadata = await homeMetadata(paramsFor(locale));

    expect(metadata.openGraph?.url).toBe(url);
    expect(metadata.alternates?.canonical).toBe(url);
    expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual(
      HREFLANGS,
    );
  });

  it("sends twitter:creator", async () => {
    const metadata = await homeMetadata(paramsFor("en"));

    expect(metadata.twitter).toMatchObject({ creator: "@ealanisln" });
  });
});

describe("locale layout metadata", () => {
  it.each([
    ["en", SITE_URL],
    ["es", `${SITE_URL}/es`],
  ])("builds every URL from the site origin for %s", async (locale, url) => {
    const metadata = await layoutMetadata(paramsFor(locale));

    expect(metadata.metadataBase?.origin).toBe(new URL(SITE_URL).origin);
    expect(metadata.openGraph?.url).toBe(url);
    expect(metadata.alternates?.canonical).toBe(url);
  });
});

describe("blog index metadata", () => {
  it.each([
    ["en", `${SITE_URL}/blog`],
    ["es", `${SITE_URL}/es/blog`],
  ])("sets og:url and canonical to the 200 URL for %s", async (locale, url) => {
    const metadata = await blogMetadata(paramsFor(locale));

    expect(metadata.openGraph?.url).toBe(url);
    expect(metadata.alternates?.canonical).toBe(url);
    expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual(
      HREFLANGS,
    );
  });

  it("sends twitter:creator", async () => {
    const metadata = await blogMetadata(paramsFor("en"));

    expect(metadata.twitter).toMatchObject({ creator: "@ealanisln" });
  });
});
