import { beforeEach, describe, expect, it, vi } from "vitest";
import { postDetailQuery } from "@/sanity/lib/queries";
import { getPost } from "../get-post";

const { safeFetchSingle, cacheSpy } = vi.hoisted(() => ({
  safeFetchSingle: vi.fn(),
  cacheSpy: vi.fn(),
}));

vi.mock("@/sanity/lib/client", () => ({ safeFetchSingle }));

// React's `cache()` only memoizes inside a Server Components render (the
// react-server build); the client build vitest resolves is a pass-through.
// Stand in a request-scoped memo with the same contract — keyed on the
// argument — so the test can prove the loader is wrapped and that two callers
// in one request share a single fetch.
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    cache: <A, R>(fn: (arg: A) => R) => {
      cacheSpy(fn);
      const memo = new Map<A, R>();
      return (arg: A) => {
        if (!memo.has(arg)) memo.set(arg, fn(arg));
        return memo.get(arg) as R;
      };
    },
  };
});

// `cache()` wraps the loader once, when the module is imported. Mock call
// history is cleared before every test, so read the count here.
const cacheCallsAtImport = cacheSpy.mock.calls.length;

describe("getPost", () => {
  beforeEach(() => {
    safeFetchSingle.mockReset();
  });

  it("is wrapped in React cache()", () => {
    expect(cacheCallsAtImport).toBe(1);
  });

  it("fetches the detail projection by slug", async () => {
    safeFetchSingle.mockResolvedValue({ _id: "post-1" });

    await expect(getPost("slug-a")).resolves.toEqual({ _id: "post-1" });
    expect(safeFetchSingle).toHaveBeenCalledWith(postDetailQuery, {
      slug: "slug-a",
    });
  });

  it("issues one Sanity query when metadata and page ask for the same slug", async () => {
    safeFetchSingle.mockResolvedValue({ _id: "post-2" });

    const [forMetadata, forPage] = await Promise.all([
      getPost("slug-b"),
      getPost("slug-b"),
    ]);

    expect(safeFetchSingle).toHaveBeenCalledTimes(1);
    expect(forPage).toBe(forMetadata);
  });

  it("does not share results across different slugs", async () => {
    safeFetchSingle.mockResolvedValue(null);

    await getPost("slug-c");
    await getPost("slug-d");

    expect(safeFetchSingle).toHaveBeenCalledTimes(2);
  });
});
