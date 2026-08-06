import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// next-sanity validates the Presentation preview secret; the handler it returns
// is stubbed so the route's own guard clause is what gets exercised
const mockEnableHandler = vi.fn(
  async () => new Response("ok", { status: 200 }),
);
const mockDefineEnableDraftMode = vi.fn(() => ({ GET: mockEnableHandler }));
vi.mock("next-sanity/draft-mode", () => ({
  defineEnableDraftMode: (config: unknown) => mockDefineEnableDraftMode(config),
}));

const mockWithConfig = vi.fn(() => ({ __isTokenClient: true }));
vi.mock("@/sanity/lib/client", () => ({
  client: {
    withConfig: (config: unknown) => mockWithConfig(config),
  },
}));

async function getHandler() {
  const routeModule = await import("../enable/route");
  return routeModule.GET;
}

function createRequest(): Request {
  return new Request(
    "http://localhost:3000/api/draft-mode/enable?sanity-preview-secret=abc",
  );
}

describe("GET /api/draft-mode/enable", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("returns 401 when no read token is configured", async () => {
    delete process.env.SANITY_API_READ_TOKEN;
    const GET = await getHandler();

    const response = await GET(createRequest());

    expect(response.status).toBe(401);
    await expect(response.text()).resolves.toBe("Draft mode is not configured");
    // Without a token there is nothing to validate the preview secret with
    expect(mockDefineEnableDraftMode).not.toHaveBeenCalled();
  });

  it("delegates to the next-sanity handler when a read token is configured", async () => {
    process.env.SANITY_API_READ_TOKEN = "test-read-token";
    const GET = await getHandler();

    const request = createRequest();
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(mockEnableHandler).toHaveBeenCalledWith(request);
  });

  it("hands the read token to the client used for secret validation", async () => {
    process.env.SANITY_API_READ_TOKEN = "test-read-token";
    const GET = await getHandler();

    await GET(createRequest());

    expect(mockWithConfig).toHaveBeenCalledWith({ token: "test-read-token" });
    expect(mockDefineEnableDraftMode).toHaveBeenCalledWith({
      client: { __isTokenClient: true },
    });
  });
});
