import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { THEME_COLOR } from "@/config/theme";
import enHome from "../../../messages/en/home.json";
import manifest from "../manifest";

const publicDir = path.join(process.cwd(), "public");

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string): string {
  const buffer = readFileSync(file);
  return `${buffer.readUInt32BE(16)}x${buffer.readUInt32BE(20)}`;
}

describe("manifest", () => {
  it("names the site from the verbatim home metadata", () => {
    const result = manifest();

    expect(result.name).toBe(enHome.meta.title);
    expect(result.description).toBe(enHome.meta.description);
    expect(result.short_name).toBeTruthy();
    expect(result.short_name!.length).toBeLessThanOrEqual(12);
  });

  it("starts at the root in a supported display mode", () => {
    const result = manifest();

    expect(result.start_url).toBe("/");
    expect(result.display).toBe("standalone");
  });

  it("takes its colors from the design tokens", () => {
    const result = manifest();
    const css = readFileSync(
      path.join(process.cwd(), "src/styles/index.css"),
      "utf8",
    );
    const lightBg = css.match(/:root\s*\{[^}]*?--bg:\s*(#[0-9a-fA-F]{6})/)?.[1];

    expect(result.theme_color).toBe(THEME_COLOR.light);
    expect(result.background_color).toBe(THEME_COLOR.light);
    expect(lightBg?.toLowerCase()).toBe(result.background_color!.toLowerCase());
  });

  it.each(["192x192", "512x512"])(
    "lists a %s PNG icon, the sizes browsers need to offer installing",
    (sizes) => {
      const icon = (manifest().icons ?? []).find(
        (candidate) => candidate.sizes === sizes,
      );

      expect(icon?.type).toBe("image/png");
      expect(icon?.purpose).toBe("any");
    },
  );

  it("only references icons that exist in public/ with their real sizes", () => {
    const icons = manifest().icons ?? [];

    expect(icons.length).toBeGreaterThan(0);
    for (const icon of icons) {
      const file = path.join(publicDir, icon.src);
      expect(existsSync(file), `${icon.src} is missing from public/`).toBe(
        true,
      );
      if (icon.type === "image/png") {
        expect(icon.sizes).toBe(pngSize(file));
      }
    }
  });
});
