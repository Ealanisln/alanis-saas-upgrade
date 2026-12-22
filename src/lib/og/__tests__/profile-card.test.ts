import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { defaultLocale, siteConfig } from "@/config/i18n";
import enPortfolio from "../../../../messages/en/portfolio.json";
import esPortfolio from "../../../../messages/es/portfolio.json";
import {
  PROFILE_CARD_SIZE,
  getProfileCardAlt,
  getProfileCardCopy,
  profileCardPath,
} from "../profile-card";

describe("getProfileCardCopy", () => {
  it.each([
    ["en", enPortfolio.hero],
    ["es", esPortfolio.hero],
  ] as const)("uses the hero copy verbatim for %s", (locale, hero) => {
    const copy = getProfileCardCopy(locale);

    expect(copy.name).toBe(hero.name);
    expect(copy.role).toBe(hero.role);
    expect(copy.badge).toBe(hero.badge);
    expect(copy.badgeZone).toBe(hero.badgeZone);
    expect(copy.termUser).toBe(hero.termUser);
    expect(copy.termOutput).toEqual([
      [hero.term1],
      [hero.term2a, hero.term2b],
      [hero.term3],
    ]);
  });

  it("shows the canonical host", () => {
    expect(getProfileCardCopy("en").host).toBe("www.alanis.dev");
  });

  it("localizes the role", () => {
    expect(getProfileCardCopy("en").role).not.toBe(
      getProfileCardCopy("es").role,
    );
  });
});

describe("profileCardPath", () => {
  it("gives each locale its own PNG, outside the locale proxy", () => {
    expect(profileCardPath("en")).toBe("/og/profile-en.png");
    expect(profileCardPath("es")).toBe("/og/profile-es.png");
  });

  it("falls back to the default locale for an unknown one", () => {
    expect(profileCardPath("fr")).toBe("/og/profile-en.png");
  });
});

describe("site default social image", () => {
  it("is the default locale's card, a path that exists", () => {
    expect(siteConfig.images.ogImage).toBe(profileCardPath(defaultLocale));
  });
});

describe("getProfileCardAlt", () => {
  it("names the person and the role shown in the image", () => {
    expect(getProfileCardAlt("en")).toBe(
      "Emmanuel Alanis — Senior Full Stack Developer",
    );
    expect(getProfileCardAlt("es")).toBe(
      "Emmanuel Alanis — Desarrollador Full Stack Senior",
    );
  });
});

describe("profile card assets", () => {
  it("is the standard social image size", () => {
    expect(PROFILE_CARD_SIZE).toEqual({ width: 1200, height: 630 });
  });

  it.each([
    "Geist-Medium.ttf",
    "Geist-SemiBold.ttf",
    "Geist-Bold.ttf",
    "JetBrainsMono-Medium.ttf",
  ])("ships the %s font the renderer reads", (file) => {
    expect(existsSync(join(process.cwd(), "src/assets/fonts", file))).toBe(
      true,
    );
  });
});
