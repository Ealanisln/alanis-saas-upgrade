// @vitest-environment node
import { NextRequest, NextResponse } from "next/server";
import { describe, it, expect, vi } from "vitest";
import proxy from "../proxy";

// vi.mock is hoisted above the imports. next-intl's handler is stubbed with a plain pass-through so the proxy's own
// header/cookie logic is what gets exercised
vi.mock("next-intl/middleware", () => ({
  default: () => () => NextResponse.next(),
}));

vi.mock("../i18n/routing", () => ({ routing: {} }));

function createRequest(path: string, cookie?: string): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

describe("proxy x-locale cookie", () => {
  it("sets the cookie on a first visit without one", () => {
    const response = proxy(createRequest("/"));

    expect(response.cookies.get("x-locale")?.value).toBe("en");
    expect(response.headers.get("set-cookie")).toContain("x-locale=en");
  });

  it("sets the cookie for Spanish paths without one", () => {
    const response = proxy(createRequest("/es/blog"));

    expect(response.cookies.get("x-locale")?.value).toBe("es");
  });

  it("does not emit Set-Cookie when the cookie already matches (en)", () => {
    const response = proxy(createRequest("/blog", "x-locale=en"));

    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("does not emit Set-Cookie when the cookie already matches (es)", () => {
    const response = proxy(createRequest("/es", "x-locale=es"));

    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rewrites the cookie when the visitor switches locale", () => {
    const toSpanish = proxy(createRequest("/es", "x-locale=en"));
    expect(toSpanish.cookies.get("x-locale")?.value).toBe("es");

    const toEnglish = proxy(createRequest("/", "x-locale=es"));
    expect(toEnglish.cookies.get("x-locale")?.value).toBe("en");
  });

  it("keeps the x-locale response header regardless of the cookie", () => {
    expect(
      proxy(createRequest("/es", "x-locale=es")).headers.get("x-locale"),
    ).toBe("es");
    expect(proxy(createRequest("/")).headers.get("x-locale")).toBe("en");
  });

  it("keeps the cookie attributes when it does set it", () => {
    const setCookie = proxy(createRequest("/")).headers.get("set-cookie") ?? "";

    expect(setCookie).toContain("Path=/");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
  });
});
