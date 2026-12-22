import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_COLOR } from "@/config/theme";
import Nav from "../Nav";

const { theme, setTheme } = vi.hoisted(() => ({
  theme: {
    resolvedTheme: undefined as string | undefined,
    systemTheme: undefined as string | undefined,
  },
  setTheme: vi.fn(),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: theme.resolvedTheme,
    systemTheme: theme.systemTheme,
    setTheme,
  }),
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

describe("Nav theme toggle", () => {
  const clickToggle = () =>
    fireEvent.click(screen.getAllByRole("button", { name: /themeAria/ })[0]);

  beforeEach(() => {
    setTheme.mockClear();
  });

  it("stores an explicit choice when it differs from the device setting", () => {
    theme.resolvedTheme = "light";
    theme.systemTheme = "light";
    render(<Nav />);
    clickToggle();
    expect(setTheme).toHaveBeenCalledWith("dark");
  });

  it("goes back to following the device when the toggle lands on its setting", () => {
    theme.resolvedTheme = "dark";
    theme.systemTheme = "light";
    render(<Nav />);
    clickToggle();
    expect(setTheme).toHaveBeenCalledWith("system");
  });

  it("overrides a dark device setting with an explicit light choice", () => {
    theme.resolvedTheme = "dark";
    theme.systemTheme = "dark";
    render(<Nav />);
    clickToggle();
    expect(setTheme).toHaveBeenCalledWith("light");
  });
});
