import { describe, it, expect, vi, beforeEach } from "vitest";

// draftMode() is request-scoped; only `disable` is used by this route
const mockDisable = vi.fn();
vi.mock("next/headers", () => ({
  draftMode: vi.fn(async () => ({ disable: mockDisable })),
}));

async function getHandler() {
  const routeModule = await import("../disable/route");
  return routeModule.GET;
}

function createRequest(search = ""): Request {
  return new Request(`http://localhost:3000/api/draft-mode/disable${search}`);
}

describe("GET /api/draft-mode/disable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("clears draft mode and redirects home when no target is given", async () => {
    const GET = await getHandler();

    const response = await GET(createRequest());

    expect(mockDisable).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("redirects to a same-origin relative path", async () => {
    const GET = await getHandler();

    const response = await GET(createRequest("?redirect=/blog/my-post"));

    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/blog/my-post",
    );
  });

  it("preserves a locale-prefixed target", async () => {
    const GET = await getHandler();

    const response = await GET(createRequest("?redirect=/es/blog/my-post"));

    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/es/blog/my-post",
    );
  });

  it("refuses a protocol-relative target instead of open-redirecting", async () => {
    const GET = await getHandler();

    const response = await GET(createRequest("?redirect=//evil.example.com"));

    expect(response.headers.get("location")).toBe("http://localhost:3000/");
  });

  it("refuses an absolute off-origin target", async () => {
    const GET = await getHandler();

    const response = await GET(
      createRequest("?redirect=https%3A%2F%2Fevil.example.com%2Fphish"),
    );

    expect(response.headers.get("location")).toBe("http://localhost:3000/");
    // Leaving preview must still happen even when the target is rejected
    expect(mockDisable).toHaveBeenCalledTimes(1);
  });
});
