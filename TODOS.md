# TODOS

## Visual editing / Presentation

### End-to-end coverage for the preview flow

**Priority:** P2
The Studio → Presentation → enable → edit → click-to-edit loop is only verified by hand. Unit tests cover the draft-mode client selection and both `/api/draft-mode` routes, and `e2e/visual-editing.spec.ts` asserts the public site ships no overlay, but nothing exercises the real handshake. That e2e needs a real Sanity project with an authenticated Studio session and a Viewer `SANITY_API_READ_TOKEN`. Note: Presentation does not work in Safari at all (sanity-io/sanity#12806, open) — use Chrome for any e2e run.

## CI / Infrastructure

### Run the Sanity Studio e2e spec in CI

**Priority:** P1
`e2e/sanity-studio.spec.ts` self-skips when `NEXT_PUBLIC_SANITY_PROJECT_ID` is the `ci-placeholder` fallback, so the riskiest surface (embedded Studio) is still not exercised by the pipeline. The workflow side is done: `.github/workflows/ci.yml` now reads `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET` and `NEXT_PUBLIC_SANITY_API_VERSION` from repository variables (then same-named secrets, then the placeholders). Remaining: the repo owner sets those three under Settings → Secrets and variables → Actions → Variables (no write token needed), then confirms the 7 studio tests run and pass on the next CI run.

## Proxy / Routing

### Measure the CDN effect of the conditional x-locale cookie

**Priority:** P3
`src/proxy.ts` now only sets `x-locale` when its value changes, but the Vercel cache-hit behavior was never measured before or after. Compare `x-vercel-cache` HIT/MISS ratios on ISR pages (home, blog) for returning visitors once the change is deployed.

## Content / Assets

### Replace placeholder image slots with real screenshots

**Priority:** P1
The project cards (Consumer Lending 4:3, Ready Set + Destino SF 16:10) and the blog-fallback cover render neutral `bg-slot` placeholder blocks per the handoff. Source real product screenshots and drop them in. Also: several Sanity posts lack EN translations (Spanish titles show on the EN page via fallback), `publishedAt`, and categories — fix in Studio.

## Contact form

### Consider per-IP rate limiting on submitContact

**Priority:** P3
Turnstile single-use tokens are the throttle on the public contact action; without Turnstile keys the form degrades to unthrottled (send still gated on `RESEND_API_KEY`). If spam or quota burn ever shows up, add a lightweight per-IP limiter (Upstash or in-memory) as defense in depth. Accepted risk in the v0.5.1 review.

## Redesign follow-ups

### Deferred redesign sub-items

**Priority:** P2
Deferred from the v0.5.0 redesign ship. The `@portabletext/react` 6 and `@vercel/analytics` 2 upgrades landed (unreleased, 2026-12-21); what remains is the dead shadcn token cleanup in the second `@theme` block of `src/styles/index.css` (`src/components/ui/*` is already clean — only `PageNotFound.tsx` is left and it uses none of these tokens):

- `--color-input` through `--color-card-foreground` (14 `hsl(var(--…))` tokens) and `--radius-sm` have no consumer and are not emitted in the compiled CSS: delete them, no visual change.
- `--color-border` is still emitted, but only through a class-name collision: `border-t-border` (meant as "border colour `t-border`") also compiles to `border-top-color: var(--color-border)`, which is invalid and falls back to `currentColor`. Deleting the token fixes the top edge of the blog cards (`src/components/Blog/Posts.tsx`) and the blog loading skeleton (`src/app/[locale]/blog/loading.tsx`), so it is a small visible change.
- `--radius-lg` and `--radius-md` are live: `--radius` is undefined, so every `rounded-lg` / `rounded-md` (Nav, ContactForm inputs, error pages, CodeBlock, loading skeletons, blog cards) currently renders with 0 radius. Deleting the overrides restores Tailwind's 8px / 6px. DESIGN.md specs 8px for inputs and small buttons, so this is likely the intended look, but it needs a visual check in both themes before shipping.

`@radix-ui/react-slot`, `class-variance-authority`, `tw-animate-css` (its `@import` in `index.css`) and `components.json` have no remaining consumer in `src/` and can go in the same pass.

### CSP hardening: drop 'unsafe-inline' from script-src

**Priority:** P3
`script-src` keeps `'unsafe-inline'`, which blunts the CSP's XSS protection. Move to nonce-based script-src (Next.js supports nonces via the proxy/headers) or hashes. From the v0.6.0 release review. Investigated 2026-12-21, not implemented: nonces require every page to render dynamically (no ISR, no CDN-cached HTML) and the CSP to move from `next.config.js` into `src/proxy.ts`. The site is already fully dynamic because `src/app/layout.tsx` calls `cookies()`, so nonces cost nothing today but would rule out ever restoring static/ISR rendering. Decide that first.

## Completed

### Move the blog OG image route off the Edge Runtime

**Priority:** P3
Next.js 16.4 logs "The Edge Runtime is deprecated" at build time for the route that sets `runtime = "edge"` (the blog `opengraph-image`). Switch it to the `nodejs` runtime and confirm the generated image is unchanged. Noticed during the 16.4.6 security bump (2026-12-21).
`src/app/[locale]/blog/[slug]/opengraph-image.tsx` no longer exports `runtime`, so it runs on the default Node.js runtime (the Next 16.4 docs say to remove the export rather than set `"nodejs"`); the dead `runtime = "edge"` export in `src/lib/og-utils.tsx`, a module no route imports, is gone too. The route loads no local fonts or assets, so the JSX, size and Sanity fetch are untouched. Both build warnings are gone.
**Completed:** unreleased (2026-12-21)

### Deduplicate the post-detail Sanity fetch

**Priority:** P3
`src/app/[locale]/blog/[slug]/page.tsx` fetches the same document twice per request — once in `generateMetadata`, once in the page body — with slightly different projections, so Next's request memoization cannot dedupe them. Wrapping one loader in React `cache()` with a superset projection collapses it to a single round-trip. Pre-existing, made slightly heavier under draft mode by the stega payload.
One `getPost(slug)` loader (`src/app/[locale]/blog/[slug]/get-post.ts`) wrapped in React `cache()` now serves both `generateMetadata` and the page body from the superset `postDetailQuery` in `src/sanity/lib/queries.ts`.
**Completed:** unreleased (2026-12-21)

### Reduce repeated stegaClean work in list rendering

**Priority:** P3
`src/components/Blog/Posts.tsx` calls `stegaClean` inside the sort comparator, so it runs O(n log n) times instead of O(n), plus three more per row. Decorate-sort-undecorate (map once to precomputed clean values, sort on those) would make it O(n). `stegaClean` is a JSON round-trip plus a regex pass, and it runs on the published path too where no payload can exist.
`Posts.tsx` now decorates each post once (clean `_updatedAt`, slug and title), sorts on the precomputed timestamp and renders from the decorated values: 3 `stegaClean` calls per post, none in the comparator.
**Completed:** unreleased (2026-12-21)

### Author byline is inconsistent between blog cards and article pages

**Priority:** P3
Now that authors render (fixed in v0.7.0), the index cards show "date · Author" but the article header shows only the date, while the article's JSON-LD asserts an author the page never displays. Either render the byline on the article header or drop it from the card so the two surfaces agree. Raised by the design specialist during v0.7.0 ship review.
The article header now renders "Published on {date} · {Author}" like the cards (date alone when the post has no author). JSON-LD keeps its deliberate site-level `Alanis Dev` fallback for author-less posts.
**Completed:** unreleased (2026-12-21)

### Trim the home-page data payloads

**Priority:** P3
(1) The home GROQ query ships full post bodies (`pt::text`) just to count words server-side — compute the count in GROQ instead. (2) `NextIntlClientProvider` receives the full message bag; pass only the client-consumed namespaces (nav/hero/contact). From the v0.6.0 release review.
(1) `portfolioPostsQuery` (moved to `src/sanity/lib/queries.ts`) returns a numeric `wordCount` computed in GROQ instead of `pt::text` bodies; `readMinutes` takes the count. (2) `[locale]/layout.tsx` passes `pickClientMessages()` (`src/i18n/client-messages.ts`: `common`, `blog`, `portfolio.{nav,hero,contact}`) to `NextIntlClientProvider`; a test scans `useTranslations` calls so a new client namespace cannot be forgotten.
**Completed:** unreleased (2026-12-21)

### Conditional x-locale Set-Cookie for CDN cacheability

**Priority:** P2
`src/proxy.ts` set the `x-locale` cookie on every matched response even when the value was unchanged; unconditional `Set-Cookie` headers can hinder CDN caching of ISR pages. The cookie is now only set when `request.cookies.get("x-locale")?.value !== locale`, covered by `src/__tests__/proxy.test.ts`. The Vercel cache-hit measurement was not done; it is tracked in "Measure the CDN effect of the conditional x-locale cookie" above.
**Completed:** unreleased (2026-12-21)

### Pin the e2e env contract in playwright.config

**Priority:** P3
`e2e/contact.spec.ts` assumed no `RESEND_API_KEY`/Turnstile keys in the server env — a dev running `pnpm test:e2e` with real keys in `.env.local` would have sent an actual email. `playwright.config.ts` now pins the three contact vars to empty in `webServer.env` (process env beats dotenv files in Next.js, and empty counts as set), the duplicated timeout bumps from the contact/dark-mode specs moved into the config, and the ES validation e2e mirrors the EN assertions. Caveat: the pin does not reach a server that was already running and got reused.
**Completed:** unreleased (2026-12-21)

### Pin the Studio to the lockfile instead of the auto-update CDN

**Priority:** P2
The `/studio` CSP allowed `https://sanity-cdn.com` (apex) in `script-src`, granting a remote CDN permission to execute JavaScript in the alanis.dev origin that never passes through `pnpm-lock.yaml`. The apex is gone from `script-src`; only `core.sanity-cdn.com` (the Presentation bridge) remains. Two corrections to the original entry: (1) `autoUpdates` is a CLI option, not a `sanity.config.ts` key — the embedded Studio is bundled by Next and was already pinned; `deployment.autoUpdates: false` now sits in `sanity.cli.ts` to guard `sanity build`/`deploy`. (2) The apex stays in `connect-src`: Studio 6.9 polls it for the "new version available" JSON on load and every 15 minutes regardless of auto-updates, and blocking it only produces recurring console errors.
**Completed:** unreleased (2026-12-21)

### Scope frame-ancestors to the routes Presentation actually previews

**Priority:** P3
`frame-ancestors 'self'` + `X-Frame-Options: SAMEORIGIN` are now sent only on what Presentation loads in its iframe — `/`, `/es`, `/blog/**`, `/es/blog/**` and `/api/draft-mode/enable` (`framableSources` in `next.config.js`); every other route, `/studio` included, gets `'none'`/`DENY`. Same change moved the baseline rule from `/:path*` to `/(.*)`: Next compiles sources in strict mode, where `/:path*` does not match the bare root, so the home page was not receiving the security headers.
**Completed:** unreleased (2026-12-21)

### Small copy/i18n/a11y follow-ups from the v0.6.0 review

**Priority:** P3
(1) `contact.ts` builds the mail subject as `t("mailSubject") + name` — the trailing space in the translation is load-bearing and locales can't reorder; switch to an ICU placeholder `{name}`. (2) The hero Terminal typing loop ignores `prefers-reduced-motion` while the CSS animations respect it — render the finished script for reduced-motion visitors. (3) The green "AML/KYC · in production" badge keeps its light-mode pair in dark mode (~3:1 contrast); add a dark remap (e.g. `dark:text-[#34D399]`) and record it in DESIGN.md. (4) Contact email/social literals are duplicated across Contact/Footer/ContactForm/email.ts — import from `siteConfig`. (5) The theme-color hexes are hand-synced across Nav.tsx/layout.tsx/index.css — centralize.
**Completed:** unreleased (2026-12-21)

### Lazy-mount the Turnstile widget

**Priority:** P3
The Turnstile widget initializes on page load even though the contact form is the last section of the single-page portfolio. Defer initialization until the form nears the viewport (IntersectionObserver) or use Turnstile's interaction-only appearance. Deferred from the v0.5.1 review.
**Completed:** unreleased (2026-12-21)

### Delete the unused shadcn ui primitives and their deps

**Priority:** P2
Nothing outside `src/components/ui/` imports the shadcn primitives (badge, button, card, carousel, dialog, dropdown-menu, pagination, table, the index barrel) — only `PageNotFound` is live. Delete them plus the orphaned deps (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `embla-carousel-react`, `lucide-react` and its `optimizePackageImports` entry). Same sweep: `src/components/Blog/{SingleBlog,RelatedPost,SharePost,TagButton}.tsx` are unimported, and `src/styles/index.css` carries dead tokens (`--shadow-three`, `--animate-accordion-*`, the `#checkboxLabel` rule). From the v0.6.0 release review.
**Completed:** v0.6.1 (2026-07-14)

### Strip the stale Stripe entries from CSP and .env.example

**Priority:** P2
`next.config.js` allowlists js.stripe.com / api.stripe.com / hooks.stripe.com / *.stripe.com on four CSP directives but no Stripe code or dependency remains; `.env.example` keeps a Stripe key section. Remove both (or comment why they stay). Also stale: `vitest.config.ts` coverage excludes for nonexistent `src/app/{dashboard,error,new-ui}/**`, and the `next.config.js:8` comment still says "middleware" instead of `src/proxy.ts`. From the v0.6.0 release review.
**Completed:** v0.6.1 (2026-07-14)

### Serve the analytics script first-party

**Priority:** P2
`layout.tsx` loads Umami from `analytics-omega-nine.vercel.app` (allowlisted in CSP script-src/connect-src). A `*.vercel.app` subdomain is released if the project is deleted/renamed — anyone claiming it gains script execution on the site. Point a first-party domain (e.g. `analytics.alanis.dev`, which already exists) at the Umami project and load from there. Related: the instance is currently returning 500 on `/api/send` (15–24s) — page-view data is being dropped; check its database. From the v0.6.0 release review + QA.
**Completed:** v0.6.1 (2026-07-14)

### Verify the handoff logo SVGs

**Priority:** P2
`public/assets/logo-light.svg` / `logo-dark.svg` contained four `<image>` elements with no `href` — the raster laptop icon really was stripped in the design-tool export. Restored from the pre-redesign originals and re-rasterized to 9KB transparent PNGs at 3× (`/assets/logo-{light,dark}.png`); the SVGs were removed.
**Completed:** v0.5.1 (2026-07-13)

### Major visual redesign on the modernized stack

**Priority:** P1
Design folder provided as `design_handoff_portfolio/`. DESIGN.md rewritten with the new system → token layer in `src/styles/index.css` → portfolio components → single-page home in en+es, light+dark; blog data layer preserved, contact form replaced by the specced mailto flow. Deferred sub-items split into "Deferred redesign sub-items" above.
**Completed:** v0.5.0 (2026-07-12)
