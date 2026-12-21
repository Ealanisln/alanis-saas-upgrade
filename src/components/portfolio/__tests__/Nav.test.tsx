import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_COLOR } from "@/config/theme";
import Nav from "../Nav";

const { theme } = vi.hoisted(() => ({
  theme: { resolvedTheme: undefined as string | undefined },
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: theme.resolvedTheme, setTheme: vi.fn() }),
}));

describe("Nav theme-color sync", () => {
  let meta: HTMLMetaElement;

  beforeEach(() => {
    // Mirrors the static tag the root layout renders
    meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = THEME_COLOR.light;
    document.head.appendChild(meta);
  });

  afterEach(() => {
    meta.remove();
  });

  it("switches the browser chrome to the dark canvas in dark mode", () => {
    theme.resolvedTheme = "dark";
    render(<Nav />);
    expect(meta.content).toBe(THEME_COLOR.dark);
  });

  it("keeps the light canvas in light mode", () => {
    theme.resolvedTheme = "light";
    meta.content = THEME_COLOR.dark;
    render(<Nav />);
    expect(meta.content).toBe(THEME_COLOR.light);
  });
});
