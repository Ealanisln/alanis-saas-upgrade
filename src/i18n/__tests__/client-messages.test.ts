import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import enBlog from "../../../messages/en/blog.json";
import enCommon from "../../../messages/en/common.json";
import enHome from "../../../messages/en/home.json";
import enNavigation from "../../../messages/en/navigation.json";
import enPortfolio from "../../../messages/en/portfolio.json";
import esBlog from "../../../messages/es/blog.json";
import esCommon from "../../../messages/es/common.json";
import esHome from "../../../messages/es/home.json";
import esNavigation from "../../../messages/es/navigation.json";
import esPortfolio from "../../../messages/es/portfolio.json";
import {
  CLIENT_MESSAGE_NAMESPACES,
  pickClientMessages,
} from "../client-messages";

// Same shape src/i18n/request.ts builds for each locale
const allMessages = {
  en: {
    common: enCommon,
    navigation: enNavigation,
    home: enHome,
    blog: enBlog,
    portfolio: enPortfolio,
  },
  es: {
    common: esCommon,
    navigation: esNavigation,
    home: esHome,
    blog: esBlog,
    portfolio: esPortfolio,
  },
};

const resolve = (messages: unknown, namespace: string): unknown =>
  namespace
    .split(".")
    .reduce<unknown>(
      (node, segment) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[segment]
          : undefined,
      messages,
    );

const SRC_DIR = path.resolve(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [full]
      : [];
  });
}

/**
 * Every `useTranslations(...)` call in the source tree. The hook form is what
 * Client Components use (Server Components here call `getTranslations`), and a
 * hook-using module with no "use client" of its own can still end up in the
 * client bundle through an import — so all of them are treated as client
 * consumers rather than only the files carrying the directive.
 */
function findHookNamespaces() {
  const calls: { file: string; namespace: string | null }[] = [];
  for (const file of sourceFiles(SRC_DIR)) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/\buseTranslations\(\s*([^)]*)\)/g)) {
      const literal = match[1].trim().match(/^(['"`])([\w.-]+)\1$/);
      calls.push({
        file: path.relative(SRC_DIR, file),
        namespace: literal ? literal[2] : null,
      });
    }
  }
  return calls;
}

describe("pickClientMessages", () => {
  it("keeps whole top-level namespaces", () => {
    const picked = pickClientMessages(allMessages.en);

    expect(picked.common).toEqual(enCommon);
    expect(picked.blog).toEqual(enBlog);
  });

  it("keeps only the listed sections of a nested namespace", () => {
    const picked = pickClientMessages(allMessages.en);

    expect(Object.keys(picked.portfolio as object).sort()).toEqual([
      "contact",
      "hero",
      "nav",
    ]);
    expect(resolve(picked, "portfolio.nav")).toEqual(enPortfolio.nav);
    expect(resolve(picked, "portfolio.hero")).toEqual(enPortfolio.hero);
    expect(resolve(picked, "portfolio.contact")).toEqual(enPortfolio.contact);
  });

  it("leaves server-only namespaces out of the client payload", () => {
    const picked = pickClientMessages(allMessages.en);

    expect(picked).not.toHaveProperty("home");
    expect(picked).not.toHaveProperty("navigation");
    for (const section of [
      "about",
      "blog",
      "experience",
      "footer",
      "projects",
      "skills",
      "stats",
    ]) {
      expect(picked.portfolio).not.toHaveProperty(section);
    }
  });

  it("ships a smaller payload than the full bag", () => {
    for (const locale of ["en", "es"] as const) {
      const full = JSON.stringify(allMessages[locale]).length;
      const picked = JSON.stringify(
        pickClientMessages(allMessages[locale]),
      ).length;
      expect(picked).toBeLessThan(full * 0.6);
    }
  });

  it("does not mutate the source messages", () => {
    const before = JSON.stringify(allMessages.en);
    pickClientMessages(allMessages.en);
    expect(JSON.stringify(allMessages.en)).toBe(before);
  });

  it("skips namespaces that do not exist instead of inventing them", () => {
    const picked = pickClientMessages({ common: { home: "Home" } }, [
      "common",
      "missing",
      "common.nope.deeper",
    ]);

    expect(picked).toEqual({ common: { home: "Home" } });
  });

  it("merges sibling sections that share a parent", () => {
    const picked = pickClientMessages(
      { a: { b: { x: "1" }, c: { y: "2" }, d: { z: "3" } } },
      ["a.b", "a.c"],
    );

    expect(picked).toEqual({ a: { b: { x: "1" }, c: { y: "2" } } });
  });
});

describe("client namespace coverage", () => {
  const calls = findHookNamespaces();

  it("finds the known client consumers (guards the scanner itself)", () => {
    const namespaces = calls.map((call) => call.namespace);
    expect(namespaces).toContain("portfolio.nav");
    expect(namespaces).toContain("portfolio.hero");
    expect(namespaces).toContain("portfolio.contact");
    expect(namespaces).toContain("common");
  });

  it("every useTranslations call names a literal namespace", () => {
    // A bare or computed namespace needs the whole bag, which the provider no
    // longer receives — give it a literal namespace or widen the list
    expect(calls.filter((call) => call.namespace === null)).toEqual([]);
  });

  it.each(["en", "es"] as const)(
    "every useTranslations namespace is provided to the client (%s)",
    (locale) => {
      const picked = pickClientMessages(allMessages[locale]);
      const uncovered = calls.filter(
        (call) =>
          call.namespace !== null &&
          (typeof resolve(picked, call.namespace) !== "object" ||
            resolve(picked, call.namespace) === null),
      );

      expect(uncovered).toEqual([]);
    },
  );

  it.each(["en", "es"] as const)(
    "every listed namespace exists in the %s messages",
    (locale) => {
      for (const namespace of CLIENT_MESSAGE_NAMESPACES) {
        expect(resolve(allMessages[locale], namespace)).toBeTypeOf("object");
      }
    },
  );
});
