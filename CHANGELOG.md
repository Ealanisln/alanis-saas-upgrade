# Changelog

All notable changes to this project will be documented in this file.

## [0.9.9] - 2026-12-22

### Added

- 192 and 512 px icons in the web app manifest, the two sizes Chrome and Edge need before they offer to install the site

## [0.9.8] - 2026-12-22

### Changed

- The blog index title reads "Emmanuel Alanis — Blog | Alanis Dev"; it used to read "Blog - Alanis | Alanis Dev"
- The blog index description is the blog intro from the home page. Posts without an excerpt use it too

## [0.9.7] - 2026-12-22

### Changed

- The home page description is shorter and says "open to remote roles" in its first sentence. Social previews cut the old one before that part

### Fixed

- The site's default social image pointed at a path that does not exist. No page used that default

## [0.9.6] - 2026-12-22

### Changed

- The image shown when the home page or the blog index is shared carries the name and the role, in the language of the page. It is drawn as the site's hero: availability pill, name, role and the terminal card. The old image said "Alanis WEB DEVELOPER"

## [0.9.5] - 2026-12-22

### Fixed

- The home page's structured data carries the person inside the profile page entry. It used to point at a separate entry, which Google's documentation does not confirm it reads

## [0.9.4] - 2026-12-22

Search engine and AI assistant visibility.

### Added

- `/llms.txt` and `/es/llms.txt`: a short profile for AI assistants, built from the site's own copy
- RSS feeds for the blog at `/feed.xml` and `/es/feed.xml`
- A web app manifest
- The home page describes the site, the profile page and the person as structured data, with skills, current employers and city

### Changed

- The site declares `www.alanis.dev`, the address it is served from, in canonical tags, language alternates, the sitemap and `robots.txt`. They used to declare `alanis.dev`, which redirects
- `robots.txt` names the search and AI crawlers it allows, and keeps the Studio and the API out of them
- Blog post titles read "<post> | Alanis Dev"; the site name appeared twice
- The sitemap lists a default-language alternate for every page, and static pages no longer report the time of the request as their last change
- Blog structured data uses each post's real publish and update dates

### Fixed

- Crawlers that do not run JavaScript get the title, description and canonical tag of a blog post in the page head. Most received them in the body
- A blog post that does not exist answers 404. It used to answer 200
- Code blocks are part of the page HTML. They used to appear only after JavaScript ran
- Images inside a post body are shown. They were being dropped
- Post links on the blog listing no longer go through `/en/blog/...` and a redirect

### Removed

- The loading skeleton on the home page and on blog posts. It was what made a missing post answer 200

## [0.9.3] - 2026-12-22

Maintenance release. Nothing a visitor sees changes.

### Changed

- TypeScript 6. The deprecated `baseUrl` setting is gone from `tsconfig.json`; the `@/` import alias works as before and no source file changed
- `react-syntax-highlighter` 16, the library that colors code blocks in blog posts

### Removed

- `jsconfig.json`. Next.js ignored it because the project has a `tsconfig.json`, and its `@/` alias pointed at the wrong folder

## [0.9.2] - 2026-12-22

Maintenance release. Nothing a visitor sees changes.

### Changed

- 28 dependencies are updated to their latest minor and patch versions. This clears most of the high-severity advisories the audit reported in production dependencies
- The unit tests run on Vitest 5. The previous version pulled in a package with two critical advisories
- Coverage counts every source file, tested or not, so the thresholds are checked against the whole codebase
- The dependency check in CI no longer fails when the npm advisory service is down. A real critical advisory still blocks the pull request
- End-to-end tests in CI run against the real Sanity project, so the Studio tests and the 404 social image tests are no longer skipped
- `lint-staged` 17 and `@vitejs/plugin-react` 6, both development tools
- The GitHub Actions used by CI are updated to their current major versions, still pinned to an exact commit

## [0.9.1] - 2026-12-22

### Changed

- A social preview image is only served for blog posts that exist. A made-up post address used to get a generic image; it now gets a 404, in English and in Spanish
- Responses no longer name the framework that serves the site, and the outdated `X-XSS-Protection` header is gone. Current browsers ignore that header
- Two critical security advisories in production dependencies are patched
- Every pull request is checked for critical advisories in production dependencies, and dependency and workflow updates arrive as weekly pull requests
- The CI workflows run with read-only access to the repository and use actions pinned to an exact commit
- Git ignores every local environment file, not only the `.local` ones. `.env.example` stays tracked

### Removed

- The API client, its `useApi` hook and the `NEXT_PUBLIC_API_BASE_URL` setting. No page used them, and the client read a sign-in token from browser storage
- The `axios` and `vercel` dependencies, which nothing used

## [0.9.0] - 2026-12-21

### Added

- The site follows your device's light or dark setting. A first visit opens in whichever one the device uses, and switching the device while the page is open switches the site with it. The toggle in the nav still overrides the device; toggling back onto the device's own setting hands control back to it. On phones the browser toolbar takes the matching colour from the first paint

### Changed

- Corners are rounded again where the design calls for it. Contact form fields, nav buttons, code blocks, article cover images and the error-page buttons were rendering square; they now use the 8px and 6px radii from the design system. Blog cards on the index use the 16px card radius, the same as the project cards on the home page
- Social preview images for blog posts are generated on the standard Node.js runtime instead of the Edge Runtime, which Next.js has deprecated. The images look the same
- The end-to-end tests run on WebKit, Safari's engine, on a developer machine. They were skipped there because the local test server asked the browser to load every asset over https

### Fixed

- Safari's Adaptive Dark Mode (Safari 27.3) no longer repaints the light theme. With that setting on, the page background turned dark while the name, role and logo in the hero kept their dark colour, so they could not be read

### Removed

- Leftover styling tokens and three unused packages from a component kit the site stopped using. Nothing changes on screen beyond the corners above

## [0.8.0] - 2026-12-21

### Added

- Vetify joins the portfolio. Featured Projects has a new card for the veterinary-clinic SaaS, with a link to the live product, and the Experience timeline has a "Founder & Lead Developer" entry between the two existing roles. Both appear in English and Spanish
- Blog articles show who wrote them. The article header now reads "date · author", matching the cards on the blog index, which already did
- Visitors who ask their device for reduced motion see the hero terminal already typed out instead of the typing animation

### Changed

- The home page and blog send less data. The home page no longer downloads every post's full text just to estimate reading time, article pages fetch their post once instead of twice, and the translation bundle sent to the browser is about a third of its previous size. Reading times may shift by a minute on a few posts because paragraphs are now counted correctly
- The contact form's anti-bot check loads only when the form comes near the screen, a field gets focus, or someone tries to send. Before, it loaded with the page for every visitor
- The green "AML/KYC · in production" badge is readable in dark mode. Its contrast went from about 3:1 to 8:1
- The locale cookie is set only when the language actually changes, instead of on every response
- Next.js updated to 16.4.6, plus routine updates to the article renderer, analytics, the HTTP client and the email library

### Fixed

- A name containing braces, quotes or angle brackets can no longer break the subject line of a contact-form email
- The contact details on the page stay fixed to the published address. They could previously be swapped by a deployment setting

### Security

- Next.js 16.4.6 closes 16 published advisories in the framework, five of them rated critical, including remote code execution through image optimization and through generated social-preview images
- Other sites can no longer frame any page. Framing is allowed only from this site's own editor, and only for the home page and blog pages it previews. Everything else, the editor included, refuses to be framed
- The editor page no longer permits scripts from Sanity's general module CDN, only from the one host its preview bridge needs
- Running the end-to-end tests on a machine with real email keys can no longer send a real email

### Removed

- Six outdated report files from the repository root that described the site before the redesign

## [0.7.0] - 2026-08-06

### Added

- Live preview in the Studio. Open a post, hit **Presentation**, and the real site renders next to the editor with your unpublished draft in place — click any paragraph, heading or the cover image on that preview and the editor jumps straight to that field. Previously the only way to see how a post looked was to publish it. Works in both English and Spanish; needs a Viewer-role `SANITY_API_READ_TOKEN` (documented in the README)
- Presentation's drafts/published switcher works, so you can check what the public actually sees without leaving the editor

### Fixed

- Post authors were missing everywhere. The blog cards and article pages had been rendering a blank byline, and the structured data Google reads named the site instead of the writer — the localization step was silently dropping the author field
- The Studio had a strip of dead space above and below the editor, which cost roughly 200px of working height on every screen
- Preview links, dates and reading times stay correct while previewing. The invisible markers that make click-to-edit work no longer leak into URLs, publication dates or word counts

### Changed

- Sanity Studio updated to 6.9 (from 6.4), which is what makes the preview handshake work at all
- The site may now be framed by its own Studio so the preview pane can render it. Third-party sites are still refused, so the clickjacking protection is unchanged

### Security

- Leaving preview mode could be redirected to an outside site. The "exit preview" link accepted a crafted address that slipped past its safety check and sent visitors to another domain, which is the shape of a convincing phishing hop from a trusted URL. It now resolves the address and refuses anything that leaves this site
- The CMS read token is now structurally prevented from reaching the browser: it moved behind a `server-only` boundary, so any change that would bundle it into client-side code fails the build instead of shipping the secret

## [0.6.1] - 2026-07-14

### Changed

- Analytics now loads from the first-party domain `analytics.alanis.dev` — Umami runs self-hosted on the VPS (v3.2.0) with its database on a private network, replacing the retired Vercel instance whose database had become unreachable. Historical stats (20k+ events) were preserved
- Slimmer pages and stricter security policy: removed the unused UI component library remnants and their four dependencies, dead blog components, orphaned CSS, and the stale Stripe entries from the Content Security Policy

## [0.6.0] - 2026-07-14

### Added

- The "Download Résumé" button now serves the CV matching the page language: the Spanish site delivers the Spanish CV, the English site the English résumé. Both PDFs refreshed to the latest exports

### Changed

- Reworded the DXN experience across both languages: the org line now reads "Mexican SOFOM (consumer lending fintech)", the project badge shows "AML/KYC · in production", and the flagship description says "compliance-heavy, security-critical" — no more "regulated" claims
- The project cards no longer show empty gray screenshot placeholders — they render as clean text-only cards until real product captures are ready

### Fixed

- The nav logo now matches the active theme on desktop: light mode shows the dark-text wordmark directly on the header instead of a dark box; dark mode keeps the chip treatment
- Blog pages and breadcrumbs escape `<` in their JSON-LD structured data, so CMS-sourced titles can never break out of the inline script block (the home page already had this hardening; the blog routes now match)

## [0.5.1] - 2026-07-13

### Fixed

- The nav and footer show the full brand logo again — laptop icon plus wordmark. The redesign's SVG exports had silently lost the icon, leaving only the text. The mark now ships as small optimized images (~9KB each instead of the original 165KB files), crisp on retina displays in both themes

### Changed

- The contact form sends messages directly from the site again: submissions are verified by Cloudflare Turnstile (anti-bot) and delivered by email via Resend, replacing the redesign's open-your-email-client (`mailto:`) flow. While sending, the button shows progress; success confirms delivery; and a failed send shows a clickable direct-email fallback
- Verification failures are honest about whose fault they are: a rejected challenge asks the visitor to re-verify, while a Cloudflare outage or server misconfiguration shows the email fallback instead of blaming the visitor
- Without Turnstile keys configured (local development), the widget hides, the form note stops claiming anti-bot protection, and submissions still work

### Added

- Contact endpoint hardening: server-side validation mirrors the field limits, subject-line header injection is rejected, the visitor IP strengthens Turnstile verification, verification calls time out after 5s, and the security headers allow the Turnstile script
- 49 new unit tests covering the contact backend and every form state; the e2e contact suite was rewritten for the new flow

## [0.5.0] - 2026-07-12

Full visual redesign: the site is now a single-page, recruiter-focused portfolio (bilingual EN/ES, light + dark), implemented pixel-faithfully from the design handoff in `design_handoff_portfolio/`.

### Added

- Single-page portfolio at `/` (and `/es`): hero with availability pill and an animated terminal card that types `whoami` → stack → production status, "By the numbers" stats strip, About, Experience timeline, Featured Projects, Skills, Blog, and Contact sections with numbered accent eyebrows
- Blog section wired to Sanity: featured post + four recent posts (three on mobile) with locale-aware dates, estimated read time, and links into `/blog`; the handoff's sample copy renders as a placeholder when Sanity isn't configured
- Contact form with no backend: submitting opens the visitor's email client with the message pre-filled (`mailto:`), with native validation and length limits that keep the URL within OS handler limits
- Theme toggle (light default, persisted as `alanis-portfolio-theme`) and an EN/ES language toggle in the nav that keeps your place on the page; mobile browser chrome color follows the active theme
- Entrance and menu animations are disabled for visitors who prefer reduced motion; the résumé PDF downloads from the hero CTA

### Changed

- New design system: Geist type, blue `#1D4ED8` accent (lighter `#5B8AF5` in dark mode), white/near-black palettes, 1080px content width — canonical spec in `DESIGN.md`; blog and error pages reskinned via the shared tokens
- `/about` and `/contact` (plus legacy `/portfolio`, `/plans`, `/refund`, `/terms` and Spanish variants) now permanently redirect to the matching home-page sections
- Blog JSON-LD author links point at the homepage instead of the retired about page; page metadata updated to the senior full-stack positioning
- The blog section degrades gracefully: a Sanity outage or empty dataset shows the section header and "view all" link instead of erroring the page or inventing posts

### Fixed

- Section links clicked from `/blog` now land on and scroll to the right home-page section
- `<html lang>` stays correct after switching language without a reload
- Post dates render identically regardless of server timezone, and malformed CMS dates no longer break the page

### Removed

- The contact email backend (Resend + Turnstile) and its configuration — the form is client-only by design; the Turnstile origin was dropped from the CSP
- Retired marketing components (old hero, experience, projects, tech stack, language-confirmation dialog, scroll-to-top button) and their dependencies (`framer-motion`, `react-hook-form`, `resend`, `@marsidev/react-turnstile`)

## [0.4.0] - 2026-07-12

Stack-wide platform modernization with strict 1:1 visual parity — the site looks and behaves identically, but now runs on current majors as the foundation for the upcoming redesign.

### Changed

- **Tailwind CSS 3.4 → 4.3**: CSS-first configuration — `tailwind.config.ts` replaced by `@theme` tokens in `src/styles/index.css`; palette vars renamed `--color-*` → `--t-*`; custom container breakpoint steps (450–1400px) preserved; v4 class renames applied (`outline-hidden`, `shadow-xs`, `shrink-0`, opacity slash syntax)
- **Next.js 15.5 → 16.2**: first Turbopack production build; `src/middleware.ts` renamed to `src/proxy.ts` per Next 16 convention (runtime edge → Node); CI moved to Node 22 with `engines >=22.12` and `.nvmrc`
- **Sanity 4 → 6** with next-sanity 13 and internationalized-array plugin 5; `@sanity/image-url` v2 named-import migration; five studio-transitive packages removed from direct dependencies
- Linting migrated from the deprecated `next lint` to the ESLint CLI with a consolidated flat config (rules from the dead `.eslintrc.json` restored: import ordering, no-console, prefer-const, and friends)
- Font variables now live on `<html>` so Tailwind v4 `:root`-level font tokens resolve correctly (headings keep the Geist display face, code blocks keep JetBrains Mono)

### Fixed

- Proxy malformed-URL guard made case-insensitive (lowercase percent-encodings no longer bypass the 404)
- Locale detection matches `/es` exactly or as a path prefix (a future `/essays` route would no longer be tagged Spanish)
- `x-locale` cookie hardened with `secure` in production; localhost image patterns now allowed in development only
- Playwright suite freed of `networkidle` waits (a CI flake class under Next 16 prefetching) — e2e wall time dropped from ~2 minutes to ~37 seconds
- Coverage thresholds actually enforce now (the previous nested config shape was silently ignored)

### Removed

- Unused `zod` dependency and stale `package-lock.json` (pnpm repo)
- Dead duplicate Sanity image URL builder (`src/sanity/lib/image.ts`)
- Security-audit exposure: production dependency vulnerabilities down to two accepted moderates inside Sanity's CLI tooling

## [0.3.1] - 2026-04-26

### Added

- `DESIGN.md` at repo root codifying the "Production Console" design system — palette, type stack, spacing, layout, motion, anti-slop checklist, and decisions log
- `CLAUDE.md` "Design System" section instructing future Claude/CC sessions to read `DESIGN.md` before any visual work
- Portfolio repositioned as **AI-first developer**: hero, about, and experience copy rewritten to lead with AI orchestration (Claude Code as daily driver, plus Cursor / Codex / Gemini for specialized roles); badges, terminal prompt, and stats updated to match

### Changed

- Heading + body font swapped from Space Grotesk + IBM Plex Sans to **Geist** (Vercel)
- Mono font swapped from IBM Plex Mono to **JetBrains Mono**
- Light-mode background swapped from pure white to warm-paper `#FAFAF7`
- Dark-mode background tightened from `#0D1117` to `#0B0D0E`
- Single-accent palette: GitHub-blue `#2f81f7` primary and purple `#8250df` accent retired in favor of signal-orange `#FF5C1F` (light) / `#FF6A2C` (dark)
- Tailwind legacy color literals (`black`, `dark`, `gray-dark`, `gray-light`, `stroke`, `body-color`, `bg-color-dark`) remapped to new palette equivalents
- `shadow-submit` tint changed from blue to orange
- `meta theme-color` (light + dark) updated to match new bg tokens
- Spanish locale flag changed from `🇪🇸` to `🇲🇽` to better reflect the LATAM audience
- `LanguageConfirmation` banner readability — replaced the `from-primary to-primary/90` gradient (which faded into the page) with solid `bg-primary`, and bumped the dismiss button from `border-white/50` to full `border-white` with a hover-invert so both buttons read with high contrast on the orange
- Day-job framing updated for accuracy: "Lead Developer" → "Full-Stack Developer", and copy now describes the actual team shape (2 full-stack devs + 1 IT director). Industry framing changed from generic "fintech" to the more specific Mexican regulated entity, **SOFOM**
- Location compressed to **CDMX** in the hero terminal prompt and `developer.ts` code card so the hero doesn't overflow on mobile

### Removed

- Space Grotesk, IBM Plex Sans, IBM Plex Mono Google Font imports
- `tsconfig.tsbuildinfo` from version control (was tracked despite being in `.gitignore`)

## [Unreleased]

### Added

- Sanity on-demand revalidation endpoint (`/api/revalidate`) for instant blog updates
- Unit tests for revalidation API endpoint (8 tests)
- Unit tests for Posts component including author handling (16 tests)
- Blog post OG images now display only the cover image from Sanity (no text overlay)
- Unit tests for blog post OG image component (9 tests)
- System theme option in ThemeToggler dropdown (light/dark/system) with device preference support
- Unit tests for ThemeToggler component (22 tests)
- Email internationalization for contact and quote confirmation emails
- Resend email service integration for contact and quote forms (AWDP-59)
- Cloudflare Turnstile anti-spam protection for forms (AWDP-58)
- Stripe webhook idempotency to prevent duplicate processing (AWDP-60)
- ESLint enabled in builds with all errors fixed (AWDP-62)
- Idempotency utility library for webhook handling
- Unit tests for email service and server actions
- Comprehensive unit test suite (300+ tests) (AWDP-41 to AWDP-50)
  - useApi and useQuotes hooks tests (AWDP-41)
  - API client utilities tests (AWDP-42)
  - Contact form component tests (AWDP-43)
  - SEO utilities tests (AWDP-44)
  - QuoteCalculator class tests (AWDP-46)
  - Stripe utilities tests (AWDP-48)
  - Zustand UI store tests (AWDP-49)
- E2E test suite with Playwright (62 tests)
  - Form submission flows (AWDP-45)
  - Accessibility tests with axe-core WCAG 2.1 AA (AWDP-47)
  - Dark mode toggle tests (AWDP-50)
- SEO structured data (JSON-LD) for all pages (AWDP-36)
- BreadcrumbJsonLd component for consistent breadcrumb structured data
- E2E test coverage for locale switching and navigation

### Changed

- Updated Next.js from 15.5.7 to 15.5.9 (security patch for DoS vulnerability)
- Improved pricing page structured data with proper currency formatting (USD)
- Fixed blog listing logo URL to use correct domain (alanis.dev)
- E2E tests now properly handle mobile viewport navigation

### Fixed

- Blog crash when posts have no author (added optional chaining)
- Blog OG images now use absolute URLs for Facebook/WhatsApp compatibility
- OG images now use static `/og-alanis-web-dev.jpg` for consistent branding
- Added `og:site_name` to all page metadata
- Contact form "sending" button now displays properly translated text
- Email sender domain updated to use verified updates.alanis.dev subdomain
- Email service now accepts both RESEND_API_KEY and SEND_API_KEY env variables
- Mobile navigation tests now correctly check for hamburger menu button
- Blog post navigation test waits for URL change before assertions
- Removed redundant font loading (CSS @import) - fonts now loaded via next/font

### Security

- Content-Security-Policy and enhanced security headers (AWDP-57)
- Patched CVE affecting Next.js Server Components (DoS vulnerability)
- Updated dependencies to address known vulnerabilities
