const createNextIntlPlugin = require("next-intl/plugin");

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // SEO Redirects: Handle legacy URLs only
  // NOTE: /en/* redirects are handled in src/proxy.ts, not here
  async redirects() {
    return [
      // Retired standalone pages → single-page portfolio sections.
      // Config-level 308s so crawlers see a real permanent redirect (the
      // page-level redirect stubs stream a 200 shell first).
      { source: "/about", destination: "/#about", permanent: true },
      { source: "/es/about", destination: "/es#about", permanent: true },
      { source: "/contact", destination: "/#contact", permanent: true },
      { source: "/es/contact", destination: "/es#contact", permanent: true },
      { source: "/portfolio", destination: "/#projects", permanent: true },
      { source: "/plans", destination: "/#contact", permanent: true },

      // Legacy nested route redirects
      {
        source: "/about/portfolio",
        destination: "/#projects",
        permanent: true,
      },
      { source: "/about/plans", destination: "/#contact", permanent: true },

      // Spanish route variants
      { source: "/portafolio", destination: "/es#projects", permanent: true },
      {
        source: "/portafolio/:path*",
        destination: "/es#projects",
        permanent: true,
      },
      { source: "/planes", destination: "/es#contact", permanent: true },

      // Handle missing pages (redirect to contact)
      { source: "/es/refund", destination: "/es#contact", permanent: true },
      { source: "/refund", destination: "/#contact", permanent: true },
      { source: "/terms", destination: "/#contact", permanent: true },
    ];
  },

  images: {
    // Note: 'domains' is deprecated, use 'remotePatterns' instead
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        port: "",
      },
      // Local images only resolve in dev; never allowlist local IPs in prod
      ...(process.env.NODE_ENV === "development"
        ? [
            {
              protocol: "http",
              hostname: "localhost",
              port: "",
            },
          ]
        : []),
    ],
    formats: ["image/avif", "image/webp"],
    // Next 16 blocks local-IP remotePatterns (the http://localhost entry
    // above) unless explicitly allowed; only needed for local dev
    ...(process.env.NODE_ENV === "development" && {
      dangerouslyAllowLocalIP: true,
    }),
  },

  // Security headers
  async headers() {
    // Content Security Policy
    // Note: 'unsafe-inline' for styles is required for Tailwind CSS
    // Note: 'unsafe-eval' is NEVER sent in production — see scriptSrc below
    const isDev = process.env.NODE_ENV === "development";

    // React's development build uses eval() for debugging features, and the
    // Sanity visual-editing overlay fails its handshake when eval is blocked.
    // React never uses eval in production builds, so this stays dev-only and
    // the deployed policy is unchanged.
    const scriptSrc = [
      "script-src 'self' 'unsafe-inline'",
      isDev ? "'unsafe-eval'" : null,
      "https://analytics.alanis.dev",
      "https://challenges.cloudflare.com",
    ]
      .filter(Boolean)
      .join(" ");

    // The whole policy is one header, so a route that needs a different
    // frame-ancestors has to be sent the complete policy again — hence a
    // builder rather than a constant.
    // Local e2e only (set by playwright.config.ts). The suite serves the
    // production build over http://localhost, and WebKit applies
    // upgrade-insecure-requests to localhost too: every stylesheet, script and
    // image is then requested over https and fails, so the page renders
    // unstyled and unhydrated. Chromium and Firefox exempt localhost. The flag
    // is ignored on Vercel (VERCEL is set on every build and deployment
    // there), so it cannot weaken the policy of a deployed site.
    const allowHttpAssets =
      process.env.E2E_ALLOW_HTTP_ASSETS === "1" && !process.env.VERCEL;

    const buildCsp = (frameAncestors) =>
      [
        "default-src 'self'",
        scriptSrc,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https://cdn.sanity.io",
        "font-src 'self' data:",
        "connect-src 'self' https://*.sanity.io https://analytics.alanis.dev",
        "frame-src 'self' https://challenges.cloudflare.com",
        `frame-ancestors ${frameAncestors}`,
        "form-action 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        ...(allowHttpAssets ? [] : ["upgrade-insecure-requests"]),
      ].join("; ");

    // Routes the Sanity Presentation tool (/studio/presentation) loads in its
    // preview iframe. Only these may be framed, and only by the site itself;
    // everything else refuses framing outright. Keep in sync with
    // presentationTool() in sanity.config.ts:
    //   / and /es            — Presentation's default initial URL is "/" (no
    //                          previewUrl.initial is set) and the home page
    //                          renders Sanity posts with click-to-edit overlays
    //   /blog…, /es/blog…    — the locations resolved for `post` documents.
    //                          English is unprefixed: src/proxy.ts 301s /en/*
    //   /api/draft-mode/enable — where the iframe is pointed first; it answers
    //                          with a redirect to the preview path
    const framableSources = [
      "/",
      "/es",
      "/blog/:path*",
      "/es/blog/:path*",
      "/api/draft-mode/enable",
    ];

    return [
      {
        // Baseline for every route. "/(.*)" rather than "/:path*": Next
        // compiles sources in strict mode, where "/:path*" does not match the
        // bare root "/" and would leave the home page with no headers at all.
        source: "/(.*)",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            // Legacy counterpart to frame-ancestors — the two must agree
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          {
            key: "Content-Security-Policy",
            value: buildCsp("'none'"),
          },
        ],
      },
      // Next applies every matching entry in order and a later entry
      // overwrites an earlier one that set the same key, so these must stay
      // AFTER the baseline. Third-party origins are still refused — the only
      // permission granted is the site framing itself.
      ...framableSources.map((source) => ({
        source,
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: buildCsp("'self'") },
        ],
      })),
      {
        // Sanity Studio needs a more permissive CSP. It frames the site but is
        // never framed itself, so it keeps the baseline DENY / 'none'.
        //
        // Two Sanity CDN hosts matter here and neither is covered by the
        // *.sanity.io wildcards (a CSP host never covers its own apex either):
        //   core.sanity-cdn.com — bridge.js, how NextStudio talks to the
        //     Presentation preview iframe. Missing it breaks visual editing
        //     silently, with no error in the Studio UI.
        //   sanity-cdn.com (apex) — the auto-update module CDN. connect-src
        //     ONLY: the Studio polls /v1/modules/sanity/latest/... as JSON on
        //     load and every 15 minutes to show "new version available", and
        //     does so whether or not auto-updates are on. It must never be in
        //     script-src: this Studio is bundled by Next from pnpm-lock.yaml
        //     (no import map), so no code is ever loaded from that host.
        source: "/studio/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              // font-src includes design-system-static.sanity.io: Studio 6.9+
              // serves its Inter webfonts from there
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://core.sanity-cdn.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://cdn.sanity.io https://*.sanity.io; font-src 'self' data: https://design-system-static.sanity.io; connect-src 'self' https://*.sanity.io https://*.api.sanity.io wss://*.sanity.io https://core.sanity-cdn.com https://sanity-cdn.com; frame-src 'self'; frame-ancestors 'none'",
          },
        ],
      },
    ];
  },

  // Resolve generateMetadata before the response starts, for every user agent.
  // By default Next streams the metadata of dynamic routes into <body> and only
  // blocks for a short built-in list (Bingbot, Twitterbot, Slackbot, ...); AI
  // crawlers and anything else that reads the raw HTML without running
  // JavaScript (GPTBot, ClaudeBot, PerplexityBot, CCBot, unknown bots) then
  // find no <title>, canonical, hreflang or Open Graph tags in <head>. This
  // option replaces that list, and a catch-all is the only pattern that also
  // covers crawlers nobody has listed yet.
  // Cost: on dynamic routes the first byte waits for generateMetadata instead
  // of a loading.tsx skeleton being flushed first; client-side navigations are
  // unaffected. A request with no User-Agent header at all is never matched by
  // Next and keeps streaming.
  htmlLimitedBots: /.*/,

  // Do not advertise the framework in an X-Powered-By response header
  poweredByHeader: false,

  // Performance optimizations
  compress: true,
  productionBrowserSourceMaps: false,

  // Experimental features
  experimental: {
    optimizePackageImports: [],
  },
};

module.exports = withNextIntl(nextConfig);
