import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { THEME_COLOR } from "../theme";

// CSS cannot import the TypeScript constant, so this pins the one remaining
// hand-synced pair: the browser-chrome color must equal the page background.
const css = readFileSync(
  path.resolve(process.cwd(), "src/styles/index.css"),
  "utf8",
);

const bgVar = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return /--bg:\s*(#[0-9a-f]{6})\b/i.exec(block?.[1] ?? "")?.[1];
};

describe("THEME_COLOR", () => {
  it("matches the light --bg in index.css", () => {
    expect(bgVar(":root")?.toLowerCase()).toBe(THEME_COLOR.light.toLowerCase());
  });

  it("matches the dark --bg in index.css", () => {
    expect(bgVar(".dark")?.toLowerCase()).toBe(THEME_COLOR.dark.toLowerCase());
  });

  it("keeps the values the layout and Nav shipped with", () => {
    expect(THEME_COLOR).toEqual({ light: "#F7F8FA", dark: "#0F1115" });
  });
});
