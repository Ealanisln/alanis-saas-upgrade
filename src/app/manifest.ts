import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/i18n";
import { THEME_COLOR } from "@/config/theme";
import { getDiscoveryCopy } from "@/lib/discovery/copy";

/**
 * Web app manifest, served at /manifest.webmanifest.
 *
 * A manifest is a single file with no locale negotiation, so it carries the
 * default-locale (English) copy. Colors are the light-theme canvas token
 * (`--bg` in src/styles/index.css). Icons list only files present in public/.
 */
export default function manifest(): MetadataRoute.Manifest {
  const { home } = getDiscoveryCopy("en");

  return {
    name: home.meta.title,
    short_name: siteConfig.name,
    description: home.meta.description,
    start_url: "/",
    display: "standalone",
    theme_color: THEME_COLOR.light,
    background_color: THEME_COLOR.light,
    icons: [
      // 192 and 512 are the two sizes Chromium requires before it offers to
      // install the site. Both are made from apple-icon.png: 192 scaled down,
      // 512 padded with the icon's own white background (no upscaling).
      // "any" only: the artwork reaches the edges, so a maskable crop would
      // cut it.
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-icon.png",
        sizes: "500x500",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/favicon.ico",
        sizes: "64x64",
        type: "image/x-icon",
      },
    ],
  };
}
