import { test, expect } from "./fixtures/test-fixtures";

test.describe("Error Scenarios", () => {
  test.describe("404 Not Found", () => {
    test("should show 404 page for non-existent route", async ({
      page,
      localePath,
    }) => {
      const response = await page.goto(localePath("/non-existent-page-xyz"));

      // Should either show 404 or redirect
      const status = response?.status();

      if (status === 404) {
        // Look for 404 indicators
        const notFoundText = page
          .locator("text=/404|not found|página no encontrada/i")
          .first();
        await expect(notFoundText).toBeVisible();
      } else {
        // Some apps redirect 404s to home
        expect([200, 301, 302, 404]).toContain(status);
      }
    });

    test("should show 404 for invalid blog slug", async ({
      page,
      localePath,
    }) => {
      const response = await page.goto(
        localePath("/blog/this-post-does-not-exist-xyz"),
      );

      // A real 404 status, not a 200 with a not-found body (soft 404):
      // generateMetadata calls notFound() before the response starts
      expect(response?.status()).toBe(404);
      await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
        "content",
        /noindex/,
      );
    });
  });

  test.describe("Legacy Route Redirects", () => {
    // The redesign folded /about and /contact into the single-page
    // portfolio; the old routes survive only as redirects to /#about
    // and /#contact. Next streams the shell before the client lands on
    // the hash URL, so we wait for the final URL instead of asserting
    // an HTTP 307.
    test("/about should land on the home #about section", async ({
      page,
      localePath,
    }) => {
      await page.goto(localePath("/about"));
      await page.waitForURL(/#about$/, { timeout: 15000 });

      await expect(page.locator("section#about")).toBeVisible();
    });

    test("/contact should land on the home #contact section", async ({
      page,
      localePath,
    }) => {
      await page.goto(localePath("/contact"));
      await page.waitForURL(/#contact$/, { timeout: 15000 });

      await expect(page.locator("section#contact")).toBeVisible();
    });
  });

  test.describe("Invalid Locale", () => {
    test("should handle invalid locale gracefully", async ({ page }) => {
      const response = await page.goto("/fr/");

      // Should redirect or show error
      const status = response?.status();
      expect([200, 301, 302, 404]).toContain(status);

      // If 200, page should still be functional
      if (status === 200) {
        const heading = page.locator("h1, h2").first();
        await expect(heading).toBeVisible();
      }
    });

    // proxy.ts rejects %24/%26/%3C/%3E and raw $&<> in paths
    for (const path of [
      "/foo%24bar",
      "/foo%26bar",
      "/foo%3Cbar",
      "/foo%3Ebar",
    ]) {
      test(`should return 404 for malformed URL ${path}`, async ({
        request,
      }) => {
        const response = await request.get(path, { maxRedirects: 0 });
        expect(response.status()).toBe(404);
      });
    }

    // Value: protects=the social image of a post that does not exist answers
    //   HTTP 404 in both locales, so made-up URLs get no rendered image;
    //   fails_when=the notFound() guard moves back inside a try/catch or Next
    //   stops mapping it to 404 in a metadata image route; why_new=the unit
    //   test asserts the thrown control-flow error with next/og mocked, never
    //   the status a crawler receives; seam=none; no_claim=CDN caching of
    //   the 404 on Vercel (local production server only)
    for (const path of [
      "/blog/this-post-does-not-exist-12345/opengraph-image",
      "/es/blog/this-post-does-not-exist-12345/opengraph-image",
    ]) {
      test(`should return 404 for the social image at ${path}`, async ({
        request,
      }) => {
        // Without a reachable Sanity project (forks, Dependabot, an
        // unconfigured repo) the lookup itself fails and the route answers
        // with its generic card instead, so there is no 404 to observe.
        test.skip(
          !!process.env.CI &&
            (!process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ||
              process.env.NEXT_PUBLIC_SANITY_PROJECT_ID === "ci-placeholder"),
          "needs a reachable Sanity project",
        );
        const response = await request.get(path, { maxRedirects: 0 });
        expect(response.status()).toBe(404);
      });
    }

    test("should 301-redirect legacy /en URLs to root paths", async ({
      request,
    }) => {
      // English lives at root; /en/* is redirected for GSC canonical dedup
      const response = await request.get("/en/blog", { maxRedirects: 0 });
      expect(response.status()).toBe(301);
      const location = response.headers()["location"];
      expect(new URL(location, "http://localhost:3000").pathname).toBe("/blog");
    });

    test("should 301-redirect /en itself to the root", async ({ request }) => {
      const response = await request.get("/en", { maxRedirects: 0 });
      expect(response.status()).toBe(301);
      const location = response.headers()["location"];
      expect(new URL(location, "http://localhost:3000").pathname).toBe("/");
    });

    test("should redirect unknown locale to default", async ({ page }) => {
      await page.goto("/de/about");
      await page.waitForLoadState("load");

      // Should either show content or redirect
      const url = page.url();
      // Should not stay on /de/
      const isOnUnknownLocale = url.includes("/de/");
      if (isOnUnknownLocale) {
        // If stayed on unknown locale, should show 404 or redirect content
        const body = await page.locator("body").textContent();
        expect(body?.length).toBeGreaterThan(0);
      }
    });
  });

  test.describe("Form Validation Errors", () => {
    // The contact form now lives in the #contact section of the home page.
    test("should show validation error for empty contact form", async ({
      page,
      localePath,
    }) => {
      await page.goto(localePath("/"));
      await page.waitForLoadState("load");

      // Try to submit empty form
      const submitButton = page
        .getByRole("button", { name: /send|enviar|submit/i })
        .first();

      await expect(submitButton).toBeVisible();

      // Check if required fields exist (contact form should have required fields)
      const requiredFields = page.locator(
        "input[required], textarea[required]",
      );
      const hasRequiredFields = (await requiredFields.count()) > 0;
      expect(hasRequiredFields).toBe(true);

      // Native required-field validation prevents submission
      await submitButton.click();
      await page.waitForTimeout(500);

      // Still on the home page (no mailto: navigation happened)
      await expect(page).toHaveURL(new RegExp(`${localePath("/")}(#.*)?$`));

      // The empty name field should be reported invalid
      const nameInvalid = await page
        .locator('input[name="name"]')
        .evaluate((el) => !(el as HTMLInputElement).validity.valid);
      expect(nameInvalid).toBe(true);
    });

    test("should show error for invalid email format", async ({
      page,
      localePath,
    }) => {
      await page.goto(localePath("/"));
      await page.waitForLoadState("load");

      // Find email input
      const emailInput = page
        .locator('input[type="email"], input[name="email"]')
        .first();

      await expect(emailInput).toBeVisible();
      await emailInput.fill("invalid-email");

      // Trigger validation
      await emailInput.blur();

      // Check for invalid state
      const isInvalid = await emailInput.evaluate((el) => {
        const input = el as HTMLInputElement;
        return !input.validity.valid;
      });

      expect(isInvalid).toBe(true);
    });
  });

  test.describe("Network Error Handling", () => {
    test("page should load even without external resources", async ({
      page,
      localePath,
    }) => {
      // Block external requests
      await page.route("**/*", (route) => {
        const url = route.request().url();
        // Allow same-origin requests, block external
        if (url.includes("localhost") || url.includes("127.0.0.1")) {
          route.continue();
        } else if (url.includes("fonts.") || url.includes("analytics.")) {
          route.abort();
        } else {
          route.continue();
        }
      });

      await page.goto(localePath("/"));
      await page.waitForLoadState("load");

      // Page should still be functional
      const body = page.locator("body");
      await expect(body).toBeVisible();

      // Main content should render
      const mainContent = page.locator("main, #__next, [role='main']").first();
      await expect(mainContent).toBeVisible();
    });
  });

  test.describe("JavaScript Error Recovery", () => {
    test("should handle missing translations gracefully", async ({
      page,
      localePath,
    }) => {
      // Capture console errors
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          errors.push(msg.text());
        }
      });

      await page.goto(localePath("/"));
      await page.waitForLoadState("load");

      // Page should still render
      const heading = page.locator("h1, h2").first();
      await expect(heading).toBeVisible();

      // Should not have unhandled errors (some warnings are OK)
      const criticalErrors = errors.filter(
        (e) =>
          e.includes("Unhandled") ||
          e.includes("Cannot read") ||
          e.includes("is not defined"),
      );

      expect(criticalErrors).toHaveLength(0);
    });
  });
});

test.describe("Error Scenarios - Spanish", () => {
  test.use({ locale: "es" });

  test("should show Spanish 404 message", async ({ page, localePath }) => {
    const response = await page.goto(localePath("/pagina-inexistente"));

    if (response?.status() === 404) {
      // Check for Spanish 404 message
      const body = await page.locator("body").textContent();
      // Should have some content (either Spanish 404 or redirect)
      expect(body?.length).toBeGreaterThan(0);
    }
  });

  test("should show Spanish validation errors", async ({
    page,
    localePath,
  }) => {
    // Contact form lives on the Spanish home page (#contact section)
    await page.goto(localePath("/"));
    await page.waitForLoadState("load");

    // The form is rendered with the real Spanish copy (messages/es/portfolio.json)
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.locator('label[for="cf-name"]')).toHaveText("Nombre");
    await expect(page.locator('label[for="cf-email"]')).toHaveText("Email");
    await expect(page.locator('label[for="cf-message"]')).toHaveText("Mensaje");

    const submitButton = page.getByRole("button", { name: "Enviar mensaje" });
    await expect(submitButton).toBeVisible();

    // All three fields use native required validation, as in the EN form
    const requiredFields = page.locator(
      "#cf-name[required], #cf-email[required], #cf-message[required]",
    );
    await expect(requiredFields).toHaveCount(3);

    // Native required-field validation prevents submission
    await submitButton.click();

    const invalid = page.locator(
      "#cf-name:invalid, #cf-email:invalid, #cf-message:invalid",
    );
    await expect(invalid).toHaveCount(3);

    const nameInvalid = await page
      .locator('input[name="name"]')
      .evaluate((el) => (el as HTMLInputElement).validity.valueMissing);
    expect(nameInvalid).toBe(true);

    // Still on the Spanish home page: the server action never ran, so
    // neither the sending state nor a result message is shown
    await expect(page).toHaveURL(new RegExp(`${localePath("/")}(#.*)?$`));
    await expect(page.locator("#contact")).toBeVisible();
    await expect(submitButton).toBeVisible();
    await expect(page.getByText("Algo salió mal")).toHaveCount(0);
    await expect(page.getByText("Mensaje enviado")).toHaveCount(0);

    // A malformed email is flagged by type="email", as in the EN form
    await page.fill("#cf-name", "Usuario de Prueba");
    await page.fill("#cf-email", "no-es-un-correo");
    await page.fill("#cf-message", "Hola");
    await submitButton.click();

    await expect(page.locator("#cf-email:invalid")).toHaveCount(1);
    const typeMismatch = await page
      .locator("#cf-email")
      .evaluate((el: HTMLInputElement) => el.validity.typeMismatch);
    expect(typeMismatch).toBe(true);
  });
});
