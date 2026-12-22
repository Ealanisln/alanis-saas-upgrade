import { expect, test } from "@playwright/test";

// The social preview image is served per locale from a path with a file
// extension, outside the locale proxy, and the pages point at it.
test.describe("Social preview image", () => {
  for (const locale of ["en", "es"]) {
    test(`serves the ${locale} card as a PNG`, async ({ request }) => {
      const response = await request.get(`/og/profile-${locale}.png`, {
        maxRedirects: 0,
      });

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toBe("image/png");
      // PNG signature
      expect((await response.body()).subarray(0, 4).toString("hex")).toBe(
        "89504e47",
      );
    });
  }

  test("answers 404 for a card that does not exist", async ({ request }) => {
    const response = await request.get("/og/profile-fr.png");

    expect(response.status()).toBe(404);
  });

  for (const [path, image] of [
    ["/", "/og/profile-en.png"],
    ["/es", "/og/profile-es.png"],
    ["/blog", "/og/profile-en.png"],
    ["/es/blog", "/og/profile-es.png"],
  ]) {
    test(`${path} points og:image and twitter:image at ${image}`, async ({
      page,
    }) => {
      await page.goto(path);

      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
        "content",
        new RegExp(`${image.replace(".", "\\.")}$`),
      );
      await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
        "content",
        new RegExp(`${image.replace(".", "\\.")}$`),
      );
    });
  }
});
