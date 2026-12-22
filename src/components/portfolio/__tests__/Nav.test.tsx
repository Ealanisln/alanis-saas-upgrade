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
  let metas: HTMLMetaElement[];

  beforeEach(() => {
    // Mirrors the two static tags the root layout renders, one per device
    // colour scheme
    metas = (["light", "dark"] as const).map((scheme) => {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.media = `(prefers-color-scheme: ${scheme})`;
      meta.content = THEME_COLOR[scheme];
      document.head.appendChild(meta);
      return meta;
    });
  });

  afterEach(() => {
    metas.forEach((meta) => meta.remove());
  });

  const contents = () => metas.map((meta) => meta.content);

  it("switches the browser chrome to the dark canvas in dark mode, whatever the device setting", () => {
    theme.resolvedTheme = "dark";
    render(<Nav />);
    expect(contents()).toEqual([THEME_COLOR.dark, THEME_COLOR.dark]);
  });

  it("uses the light canvas in light mode, whatever the device setting", () => {
    theme.resolvedTheme = "light";
    render(<Nav />);
    expect(contents()).toEqual([THEME_COLOR.light, THEME_COLOR.light]);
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
