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

    const cspDirectives = [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://cdn.sanity.io",
      "font-src 'self' data:",
      "connect-src 'self' https://*.sanity.io https://analytics.alanis.dev",
      "frame-src 'self' https://challenges.cloudflare.com",
      // 'self' (not 'none') so the Sanity Presentation tool at /studio can
      // frame the site for live preview. Third-party origins are still
      // refused, so clickjacking protection is unchanged — the only new
      // permission is the site framing itself.
      "frame-ancestors 'self'",
      "form-action 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "upgrade-insecure-requests",
    ];

    const ContentSecurityPolicy = cspDirectives.join("; ");

    return [
      {
        // Apply these headers to all routes
        source: "/:path*",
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
            // Legacy counterpart to frame-ancestors 'self' above — must match,
            // or the Presentation preview iframe is blocked by the older header
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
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
            value: ContentSecurityPolicy,
          },
        ],
      },
      {
        // Sanity Studio needs more permissive CSP. Two Sanity CDN hosts matter
        // here and neither is covered by the *.sanity.io wildcards:
        //   core.sanity-cdn.com — bridge.js, how NextStudio talks to the
        //     Presentation preview iframe. Missing it breaks visual editing
        //     silently, with no error in the Studio UI.
        //   sanity-cdn.com (apex) — MODULES_HOST, which the Studio fetches for
        //     its auto-update version check. A CSP host never implicitly covers
        //     its own apex, so the subdomain entry above does not grant this.
        source: "/studio/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              // font-src includes design-system-static.sanity.io: Studio 6.9+
              // serves its Inter webfonts from there
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://core.sanity-cdn.com https://sanity-cdn.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://cdn.sanity.io https://*.sanity.io; font-src 'self' data: https://design-system-static.sanity.io; connect-src 'self' https://*.sanity.io https://*.api.sanity.io wss://*.sanity.io https://core.sanity-cdn.com https://sanity-cdn.com; frame-src 'self'; frame-ancestors 'self'",
          },
        ],
      },
    ];
  },

  // Performance optimizations
  compress: true,
  productionBrowserSourceMaps: false,

  // Experimental features
  experimental: {
    optimizePackageImports: [],
  },
};

module.exports = withNextIntl(nextConfig);
