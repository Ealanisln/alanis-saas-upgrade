import { createClient } from "next-sanity";
import { describe, it, expect, vi, beforeEach, Mock } from "vitest";

// vitest.setup.ts mocks next/navigation without notFound; this route needs the
// real one so the 404 path throws Next's actual control-flow error
vi.mock(
  "next/navigation",
  async () => await vi.importActual("next/navigation"),
);

// Mock next/og ImageResponse
vi.mock("next/og", () => ({
  // A regular function: the route calls it with `new`, and an arrow function
  // cannot be constructed.
  ImageResponse: vi.fn(function (element, options) {
    return { _type: "ImageResponse", element, options };
  }),
}));

// Mock next-sanity client
vi.mock("next-sanity", () => ({
  createClient: vi.fn(() => ({
    fetch: vi.fn(),
  })),
}));

// Mock global fetch for image fetching
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("Blog Post OpenGraph Image", () => {
  let mockSanityFetch: Mock;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();

    // The route reads the Sanity project/dataset at module load
    vi.stubEnv("NEXT_PUBLIC_SANITY_PROJECT_ID", "test-project");
    vi.stubEnv("NEXT_PUBLIC_SANITY_DATASET", "test-dataset");

    // Setup Sanity mock
    mockSanityFetch = vi.fn();
    (createClient as Mock).mockReturnValue({
      fetch: mockSanityFetch,
    });

    // Setup fetch mock for image loading
    mockFetch.mockResolvedValue({
      ok: true,
      headers: new Headers({ "content-type": "image/jpeg" }),
      arrayBuffer: async () => new ArrayBuffer(8),
    });
  });

  describe("with cover image", () => {
    it("returns ImageResponse with cover image only (no text overlay)", async () => {
      // Mock post with cover image
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Test Blog Post" }],
        mainImage: {
          asset: {
            _ref: "image-abc123-1200x630-jpg",
            _type: "reference",
          },
        },
      });

      // Dynamically import to get fresh module with mocks
      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test-post", locale: "en" }),
      });

      expect(result._type).toBe("ImageResponse");
      expect(result.options).toEqual({ width: 1200, height: 630 });

      // Verify the element structure - should just have an img, no text overlays
      const element = result.element;
      expect(element.type).toBe("div");

      // Find the img element in the children
      const imgElement = element.props.children;
      expect(imgElement.type).toBe("img");
      expect(imgElement.props.style.objectFit).toBe("cover");
      expect(imgElement.props.style.width).toBe("100%");
      expect(imgElement.props.style.height).toBe("100%");
    });

    it("downloads the cover from the Sanity CDN and inlines it as a data URL", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Test Blog Post" }],
        mainImage: {
          asset: {
            // Asset ids may contain dashes: only the last two parts are
            // dimensions and format
            _ref: "image-abc-123-1200x630-jpg",
            _type: "reference",
          },
        },
      });
      mockFetch.mockResolvedValue({
        ok: true,
        headers: new Headers({ "content-type": "image/webp" }),
        arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
      });

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test-post", locale: "en" }),
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "https://cdn.sanity.io/images/test-project/test-dataset/abc-123-1200x630.jpg?w=1200&h=630&fit=crop&auto=format",
      );
      // Node.js runtime path: Buffer base64 of the downloaded bytes
      expect(result.element.props.children.props.src).toBe(
        "data:image/webp;base64,AQID",
      );
    });

    it("falls back to the title card when the asset reference is malformed", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Broken Ref" }],
        mainImage: { asset: { _ref: "image-abc", _type: "reference" } },
      });

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test-post", locale: "en" }),
      });

      expect(mockFetch).not.toHaveBeenCalled();
      expect(result.element.props.children.props.children).toBe("Broken Ref");
    });

    it("fetches post data with correct GROQ query", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Test" }],
        mainImage: {
          asset: { _ref: "image-test-800x600-png", _type: "reference" },
        },
      });

      const { default: Image } = await import("../opengraph-image");

      await Image({
        params: Promise.resolve({ slug: "my-slug", locale: "en" }),
      });

      expect(mockSanityFetch).toHaveBeenCalledWith(
        expect.stringContaining('_type == "post"'),
        { slug: "my-slug" },
      );
      // Verify author is NOT in the query (was removed)
      expect(mockSanityFetch).toHaveBeenCalledWith(
        expect.not.stringContaining("author"),
        expect.anything(),
      );
    });
  });

  describe("without cover image", () => {
    it("returns fallback with title when no cover image", async () => {
      // Mock post without cover image
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Blog Post Without Image" }],
        mainImage: null,
      });

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "no-image-post", locale: "en" }),
      });

      expect(result._type).toBe("ImageResponse");
      expect(result.options).toEqual({ width: 1200, height: 630 });

      // Fallback should show the title
      const element = result.element;
      expect(element.type).toBe("div");
      // Fallback has gradient background
      expect(element.props.style.background).toContain("linear-gradient");
    });

    it("answers 404 without rendering an image when the post does not exist", async () => {
      mockSanityFetch.mockResolvedValue(null);

      const { ImageResponse } = await import("next/og");
      const { default: Image } = await import("../opengraph-image");

      // A made-up slug must not get a rendered (and cached) image: notFound()
      // throws Next's 404 control-flow error instead
      await expect(
        Image({
          params: Promise.resolve({ slug: "non-existent", locale: "en" }),
        }),
      ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
      expect(ImageResponse).not.toHaveBeenCalled();
    });
  });

  describe("localization", () => {
    it("extracts title for requested locale", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [
          { _key: "en", value: "English Title" },
          { _key: "es", value: "Titulo en Espanol" },
        ],
        mainImage: null,
      });

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test", locale: "es" }),
      });

      // The fallback shows title, which should be Spanish
      expect(result._type).toBe("ImageResponse");
      expect(result.element.props.children.props.children).toBe(
        "Titulo en Espanol",
      );
    });

    it("falls back to English when requested locale not found", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "English Only" }],
        mainImage: null,
      });

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test", locale: "es" }),
      });

      expect(result._type).toBe("ImageResponse");
      expect(result.element.props.children.props.children).toBe("English Only");
    });
  });

  describe("error handling", () => {
    it("returns fallback on Sanity fetch error", async () => {
      mockSanityFetch.mockRejectedValue(new Error("Sanity error"));

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "error-post", locale: "en" }),
      });

      expect(result._type).toBe("ImageResponse");
      // Error fallback should have gradient background
      expect(result.element.props.style.background).toContain(
        "linear-gradient",
      );
    });

    // Value: protects=a cover download that rejects (network down) still
    //   yields the post's title card instead of a failed route;
    //   fails_when=fetchImageAsDataUrl stops catching its own errors, now
    //   that the route no longer wraps everything in an outer try/catch;
    //   why_new=the existing image-failure test only covers a resolved
    //   response with ok:false, never a rejected fetch; seam=none;
    //   no_claim=real CDN or ImageResponse rendering (fetch and next/og are
    //   mocked; unit only)
    it("shows the title card when the cover download rejects", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Network Down" }],
        mainImage: {
          asset: { _ref: "image-test-800x600-png", _type: "reference" },
        },
      });
      mockFetch.mockRejectedValue(new Error("ECONNRESET"));
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test", locale: "en" }),
      });

      expect(result._type).toBe("ImageResponse");
      expect(result.element.props.children.props.children).toBe("Network Down");
      consoleError.mockRestore();
    });

    it("returns fallback when image fetch fails", async () => {
      mockSanityFetch.mockResolvedValue({
        title: [{ _key: "en", value: "Test" }],
        mainImage: {
          asset: { _ref: "image-test-800x600-png", _type: "reference" },
        },
      });

      // Make image fetch fail
      mockFetch.mockResolvedValue({
        ok: false,
      });

      const { default: Image } = await import("../opengraph-image");

      const result = await Image({
        params: Promise.resolve({ slug: "test", locale: "en" }),
      });

      // Should return fallback since image couldn't be fetched
      expect(result._type).toBe("ImageResponse");
      expect(result.element.props.style.background).toContain(
        "linear-gradient",
      );
    });
  });

  describe("exports", () => {
    it("exports correct metadata", async () => {
      const ogImageModule = await import("../opengraph-image");

      expect(ogImageModule.size).toEqual({ width: 1200, height: 630 });
      expect(ogImageModule.contentType).toBe("image/png");
      expect(ogImageModule.alt).toBe("Alanis Dev Blog");
    });
  });
});
