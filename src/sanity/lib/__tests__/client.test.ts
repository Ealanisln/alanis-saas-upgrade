import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock next-sanity to prevent validation errors when projectId is empty.
// `withConfig` returns a distinguishable client so tests can assert which of
// the two clients a fetch was routed through.
// Implementations are (re)assigned in beforeEach — the suite's afterEach calls
// vi.restoreAllMocks(), which strips any implementation set at declaration
const draftFetch = vi.fn();
const publishedFetch = vi.fn();
const withConfig = vi.fn();

vi.mock("next-sanity", () => ({
  createClient: vi.fn(() => ({
    fetch: publishedFetch,
    withConfig,
  })),
}));

// draftMode() and the perspective cookie are controlled per-test.
// Default: draft mode off, no cookie set (so the client falls back to "drafts").
const draftModeEnabled = { value: false };
const perspectiveCookie: { value: string | undefined } = { value: undefined };
vi.mock("next/headers", () => ({
  draftMode: vi.fn(async () => ({ isEnabled: draftModeEnabled.value })),
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "sanity-preview-perspective" && perspectiveCookie.value
        ? { name, value: perspectiveCookie.value }
        : undefined,
  })),
}));

// Mock @sanity/image-url
vi.mock("@sanity/image-url", () => ({
  createImageUrlBuilder: vi.fn(() => ({
    image: vi.fn(() => ({
      width: vi.fn().mockReturnThis(),
      height: vi.fn().mockReturnThis(),
      url: vi
        .fn()
        .mockReturnValue("https://cdn.sanity.io/images/test/test/test.png"),
    })),
  })),
}));

// Store original env
const originalEnv = { ...process.env };

describe("Sanity Client", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    draftFetch.mockReset().mockResolvedValue(["draft-result"]);
    publishedFetch.mockReset().mockResolvedValue(["published-result"]);
    withConfig.mockReset().mockReturnValue({
      fetch: draftFetch,
      __isDraft: true,
    });
    draftModeEnabled.value = false;
    perspectiveCookie.value = undefined;
    // Set up default environment
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_SANITY_PROJECT_ID: "test-project",
      NEXT_PUBLIC_SANITY_DATASET: "test-dataset",
    };
    delete process.env.SANITY_API_READ_TOKEN;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = originalEnv;
  });

  describe("safeFetch", () => {
    it("returns empty array when Sanity is not configured", async () => {
      process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = "";
      process.env.NEXT_PUBLIC_SANITY_DATASET = "";

      const { safeFetch } = await import("../client");
      const result = await safeFetch("*[_type == 'post']");

      expect(result).toEqual([]);
      expect(console.warn).toHaveBeenCalledWith(
        "Sanity is not configured. Returning empty results.",
      );
    });

    it("returns empty array when projectId is ci-placeholder", async () => {
      process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = "ci-placeholder";

      const { safeFetch } = await import("../client");
      const result = await safeFetch("*[_type == 'post']");

      expect(result).toEqual([]);
    });
  });

  describe("safeFetchSingle", () => {
    it("returns null when Sanity is not configured", async () => {
      process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = "";

      const { safeFetchSingle } = await import("../client");
      const result = await safeFetchSingle("*[_type == 'post'][0]");

      expect(result).toBeNull();
      expect(console.warn).toHaveBeenCalledWith(
        "Sanity is not configured. Returning null.",
      );
    });

    it("returns null when projectId is ci-placeholder", async () => {
      process.env.NEXT_PUBLIC_SANITY_PROJECT_ID = "ci-placeholder";

      const { safeFetchSingle } = await import("../client");
      const result = await safeFetchSingle("*[_type == 'post'][0]");

      expect(result).toBeNull();
    });
  });

  describe("draft mode client selection", () => {
    it("uses the published client when draft mode is off", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-token";
      draftModeEnabled.value = false;

      const { safeFetch } = await import("../client");
      const result = await safeFetch("*[_type == 'post']");

      expect(result).toEqual(["published-result"]);
      expect(draftFetch).not.toHaveBeenCalled();
    });

    it("uses the draft client when draft mode is on", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-token";
      draftModeEnabled.value = true;

      const { safeFetch } = await import("../client");
      const result = await safeFetch("*[_type == 'post']");

      expect(result).toEqual(["draft-result"]);
      expect(publishedFetch).not.toHaveBeenCalled();
    });

    it("stays on the published client when no read token is configured", async () => {
      // CI has no token; draft mode must never be able to engage there
      draftModeEnabled.value = true;

      const { safeFetch } = await import("../client");
      const result = await safeFetch("*[_type == 'post']");

      expect(result).toEqual(["published-result"]);
      expect(draftFetch).not.toHaveBeenCalled();
    });

    it("falls back to the published client when next/headers is unavailable", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-token";
      const { draftMode } = await import("next/headers");
      vi.mocked(draftMode).mockRejectedValueOnce(
        new Error("called outside a request scope"),
      );

      const { safeFetchSingle } = await import("../client");
      const result = await safeFetchSingle("*[_type == 'post'][0]");

      expect(result).toEqual(["published-result"]);
    });
  });

  describe("draft client configuration", () => {
    // Asserted through getSanityClient, the module's only public entry point.
    // The draft factory is deliberately module-private so no caller can reach
    // past the draft-mode guard and fetch drafts unconditionally.
    it("configures the draft client for drafts with stega pointed at the studio", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-read-token";
      draftModeEnabled.value = true;

      const { getSanityClient } = await import("../client");
      await getSanityClient();

      expect(withConfig).toHaveBeenCalledWith({
        token: "test-read-token",
        perspective: "drafts",
        useCdn: false,
        stega: { enabled: true, studioUrl: "/studio" },
      });
    });

    // Regression: the perspective used to be hard-coded to "drafts", which
    // made Presentation's perspective switcher inert — selecting "Published"
    // re-rendered and still showed unpublished content. next-sanity passes the
    // Studio's selection through this cookie.
    it("honours the perspective cookie set by the Studio", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-read-token";
      draftModeEnabled.value = true;
      perspectiveCookie.value = "published";

      const { getSanityClient } = await import("../client");
      await getSanityClient();

      expect(withConfig).toHaveBeenCalledWith(
        expect.objectContaining({ perspective: "published" }),
      );
    });

    it("caches per perspective so a switch is not pinned to the first value", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-read-token";
      draftModeEnabled.value = true;

      const { getSanityClient } = await import("../client");
      perspectiveCookie.value = "drafts";
      await getSanityClient();
      perspectiveCookie.value = "published";
      await getSanityClient();

      const perspectives = withConfig.mock.calls.map((c) => c[0].perspective);
      expect(perspectives).toEqual(["drafts", "published"]);
    });

    it("builds the draft client once and reuses it per perspective", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-read-token";
      draftModeEnabled.value = true;

      const { getSanityClient } = await import("../client");
      const first = await getSanityClient();
      const second = await getSanityClient();

      expect(first).toBe(second);
      expect(withConfig).toHaveBeenCalledTimes(1);
    });

    it("never constructs the token-bearing client when draft mode is off", async () => {
      process.env.SANITY_API_READ_TOKEN = "test-read-token";
      draftModeEnabled.value = false;

      const { getSanityClient } = await import("../client");
      await getSanityClient();

      expect(withConfig).not.toHaveBeenCalled();
    });
  });

  describe("client export", () => {
    it("exports a client with fetch method", async () => {
      const { client } = await import("../client");
      expect(client).toBeDefined();
      expect(typeof client.fetch).toBe("function");
    });
  });

  describe("urlFor export", () => {
    it("exports urlFor function", async () => {
      const { urlFor } = await import("../client");
      expect(urlFor).toBeDefined();
      expect(typeof urlFor).toBe("function");
    });

    it("urlFor returns an image builder object", async () => {
      const { urlFor } = await import("../client");
      const mockSource = {
        _type: "image",
        asset: { _ref: "image-abc123-100x100-png" },
      };
      const builder = urlFor(mockSource);

      // Image builder should have chainable methods
      expect(builder).toBeDefined();
      expect(typeof builder.width).toBe("function");
      expect(typeof builder.height).toBe("function");
      expect(typeof builder.url).toBe("function");
    });
  });
});
