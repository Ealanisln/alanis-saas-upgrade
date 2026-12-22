import path from "path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    css: true,
    exclude: ["node_modules/**", "e2e/**", "**/*.e2e.*"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      // Count every source file, tested or not. Without `include`, vitest
      // only reports files a test loaded, which inflates the percentages the
      // thresholds below are checked against.
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        // Build artifacts
        "node_modules/",
        ".next/",
        "out/",
        "build/",
        "dist/",
        // Configuration files
        "**/*.config.*",
        "**/*.d.ts",
        "**/types/**",
        "src/config/**",
        "sanity.cli.ts",
        // Test files
        "**/__tests__/**",
        "**/*.test.*",
        "**/*.spec.*",
        "e2e/**",
        // Sanity CMS (configuration-heavy, tested via integration)
        "src/sanity/schemaTypes/**",
        "src/sanity/schemas/**",
        "src/sanity/schema.ts",
        "src/app/studio/**",
        ".sanity/**",
        // Static data files
        "**/*Data.tsx",
        // Migration scripts (one-time use)
        "migrations/**",
        // Next.js infrastructure
        "src/proxy.ts",
        "src/app/layout.tsx",
        "src/app/providers.tsx",
        "src/app/robots.ts",
        "src/app/sitemap.ts",
        "src/app/error.tsx",
        "src/app/[locale]/layout.tsx",
        "src/app/[locale]/error.tsx",
        "src/app/[locale]/not-found.tsx",
        // i18n infrastructure
        "src/i18n/**",
        // Re-export index files
        "**/index.ts",
        // Type-only files
        "src/lib/types.ts",
        "src/sanity/lib/types.ts",
        // Page files (covered by E2E tests)
        "src/app/**/page.tsx",
        "src/app/**/loading.tsx",
        // Legacy/demo pages
        "src/app/blog-details/**",
        "src/app/blog-sidebar/**",
        "src/app/cotizador/**",
        // UI components covered by E2E tests (portfolio logic stays in
        // coverage: Terminal.tsx and blog-utils.ts are unit-tested)
        "src/components/Blog/**",
        "src/components/portfolio/About.tsx",
        "src/components/portfolio/BlogSection.tsx",
        "src/components/portfolio/Contact.tsx",
        "src/components/portfolio/Experience.tsx",
        "src/components/portfolio/Eyebrow.tsx",
        "src/components/portfolio/Footer.tsx",
        "src/components/portfolio/Hero.tsx",
        "src/components/portfolio/Nav.tsx",
        "src/components/portfolio/Projects.tsx",
        "src/components/portfolio/Skills.tsx",
        "src/components/portfolio/Stats.tsx",
        "src/components/portfolio/icons.tsx",
        // Common UI components
        "src/components/Common/Breadcrumb.tsx",
        "src/components/Common/BreadcrumbJsonLd.tsx",
        // UI primitives (shadcn)
        "src/components/ui/badge.tsx",
        "src/components/ui/carousel.tsx",
        "src/components/ui/dialog.tsx",
        "src/components/ui/dropdown-menu.tsx",
        "src/components/ui/pagination.tsx",
        "src/components/ui/table.tsx",
        "src/components/ui/PageNotFound.tsx",
        "src/components/ui/title/**",
        // Navigation library
        "src/lib/navigation.ts",
      ],
      thresholds: {
        statements: 60,
        branches: 70,
        functions: 60,
        lines: 60,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // `server-only` throws unless resolved under the react-server condition,
      // which vitest does not set — that is exactly how it guards the client
      // build. Alias it to the package's own no-op entry so server modules
      // (e.g. src/sanity/env.server.ts) stay importable from tests. Aliasing
      // just this one specifier, rather than adding the react-server condition
      // globally, keeps React on its client build so component tests still
      // have hooks.
      "server-only": path.resolve(
        __dirname,
        "node_modules/server-only/empty.js",
      ),
    },
  },
});
