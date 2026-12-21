import { test, expect, type Page } from "@playwright/test";

/**
 * The public site must never ship the Sanity visual-editing overlay.
 *
 * `src/app/[locale]/layout.tsx` mounts next-sanity's `<VisualEditing />` only
 * when draft mode is enabled. When mounted, @sanity/visual-editing appends a
 * `<sanity-visual-editing>` custom element to the document and marks its
 * overlay nodes with `data-sanity-overlay-element`. A regular visitor (no
 * draft-mode cookie) must see neither.
 *
 * This does not cover the Studio → Presentation → edit handshake, which needs
 * a real Sanity project (see TODOS.md).
 */

const OVERLAY_SELECTOR = "sanity-visual-editing, [data-sanity-overlay-element]";

// Next.js sets this cookie when draft mode is enabled
const DRAFT_MODE_COOKIE = "__prerender_bypass";

async function expectNoVisualEditing(page: Page) {
  // The overlay is appended client-side after hydration, so let the page
  // settle before asserting absence. networkidle is best-effort: a slow
  // third-party request must not fail the test on its own.
  await page.waitForLoadState("load");
  await page
    .waitForLoadState("networkidle", { timeout: 10_000 })
    .catch(() => undefined);

  const cookies = await page.context().cookies();
  expect(cookies.map((cookie) => cookie.name)).not.toContain(DRAFT_MODE_COOKIE);

  await expect(page.locator(OVERLAY_SELECTOR)).toHaveCount(0);
}

test.describe("Visual editing overlay (public site)", () => {
  for (const path of ["/", "/es", "/blog", "/es/blog"]) {
    test(`${path} ships no visual-editing overlay`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();

      await expectNoVisualEditing(page);
    });
  }

  test("a blog post ships no visual-editing overlay", async ({ page }) => {
    await page.goto("/blog");
    await page.waitForLoadState("load");

    // Same post-link lookup as blog.spec.ts (excludes the index itself)
    const href = await page
      .locator('main a[href*="/blog/"]:not([href$="/blog/"])')
      .first()
      .getAttribute("href", { timeout: 5_000 })
      .catch(() => null);

    // CI's placeholder Sanity project has no posts to open
    test.skip(!href, "No blog posts available in this dataset");

    await page.goto(href!);
    await expect(page.locator("main")).toBeVisible();

    await expectNoVisualEditing(page);
  });
});
