/**
 * This configuration is used to for the Sanity Studio that's mounted on the `/app/studio/[[...index]]/page.tsx` route
 */

import { visionTool } from "@sanity/vision";
import { defineConfig } from "sanity";
import { defineLocations, presentationTool } from "sanity/presentation";
import { structureTool } from "sanity/structure";
import { internationalizedArray } from "sanity-plugin-internationalized-array";

// Go to https://www.sanity.io/docs/api-versioning to learn how API versioning works
import { STUDIO_BASE_PATH } from "@/sanity/constants";
import { apiVersion, dataset, projectId } from "@/sanity/env";
import { schema } from "@/sanity/schema";

// Define supported languages for internationalization
const languages = [
  { id: "en", title: "English", icon: () => "🇺🇸" },
  { id: "es", title: "Spanish", icon: () => "🇪🇸" },
];

/**
 * Unwrap an internationalized-array title for Presentation's location labels.
 *
 * `title` is stored as [{_key: "en", value}, {_key: "es", value}]. Prefer
 * English, fall back to whatever the first entry is, and tolerate a plain
 * string in case a query ever projects one.
 */
function pickLocaleTitle(title: unknown): string | undefined {
  if (typeof title === "string") return title;
  if (!Array.isArray(title)) return undefined;

  const entries = title as Array<{ _key?: string; value?: string }>;
  return (
    entries.find((entry) => entry?._key === "en")?.value ?? entries[0]?.value
  );
}

// Studio version pinning: there is no `autoUpdates` key here on purpose. It is
// a CLI option (`deployment.autoUpdates` in sanity.cli.ts), not a workspace
// option. This Studio is embedded through next-sanity and bundled by Next, so
// it always runs the `sanity` version in pnpm-lock.yaml.
export default defineConfig({
  basePath: STUDIO_BASE_PATH,
  projectId,
  dataset,
  // Add and edit the content schema in the './sanity/schema' folder
  schema,
  plugins: [
    structureTool(),
    // Live preview of the real site, with click-to-edit overlays.
    // `previewUrl.origin` is intentionally omitted so the Studio previews
    // whatever origin it is served from — localhost in dev, alanis.dev in prod,
    // and the correct URL on every Vercel preview deployment.
    //
    // Every URL previewed here must be listed in `framableSources` in
    // next.config.js, or the iframe is refused (frame-ancestors 'none'). With
    // no `previewUrl.initial`, Presentation opens on "/".
    presentationTool({
      previewUrl: {
        // `enable` is the only route key worth wiring: PreviewUrlPreviewMode
        // also declares `disable` and `check`, but both carry
        // "@deprecated - this API is not yet implemented" in sanity 6.x. The
        // disable route still exists for leaving preview manually.
        previewMode: {
          enable: "/api/draft-mode/enable",
        },
      },
      resolve: {
        locations: {
          post: defineLocations({
            // Plain attribute paths only. Presentation embeds these values in
            // the projection it builds, so an expression containing quotes or
            // commas — e.g. coalesce(title[_key == "en"][0].value, ...) —
            // breaks that query with "expected '}' following object body" and
            // the panel hangs on "Resolving locations...". `title` therefore
            // arrives as the raw internationalized array and is unwrapped
            // below, in JS, where no escaping is involved.
            select: {
              title: "title",
              slug: "slug.current",
            },
            resolve: (doc) => {
              const title = pickLocaleTitle(doc?.title) || "Untitled";

              return {
                locations: doc?.slug
                  ? [
                      // Routing is localePrefix: "as-needed" and src/proxy.ts
                      // 301s /en/* to root, so English must NOT be prefixed —
                      // a prefixed URL would bounce through a redirect and
                      // break the Presentation bridge
                      { title, href: `/blog/${doc.slug}` },
                      { title: `${title} (ES)`, href: `/es/blog/${doc.slug}` },
                      { title: "Blog index", href: "/blog" },
                    ]
                  : [],
              };
            },
          }),
        },
      },
    }),
    // Vision is a tool that lets you query your content with GROQ in the studio
    // https://www.sanity.io/docs/the-vision-plugin
    visionTool({ defaultApiVersion: apiVersion }),
    // Internationalization plugin for translatable fields
    internationalizedArray({
      languages,
      defaultLanguages: ["en"],
      fieldTypes: ["string", "text", "blockContent"],
    }),
  ],
});
