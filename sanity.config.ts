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
            select: {
              // `title` is an internationalized array, so it has to be
              // unwrapped in GROQ before Presentation can label the location
              title: `coalesce(title[_key == "en"][0].value, title[0].value)`,
              slug: "slug.current",
            },
            resolve: (doc) => ({
              locations: doc?.slug
                ? [
                    // Routing is localePrefix: "as-needed" and src/proxy.ts
                    // 301s /en/* to root, so English must NOT be prefixed —
                    // a prefixed URL would bounce through a redirect and
                    // break the Presentation bridge
                    {
                      title: doc.title || "Untitled",
                      href: `/blog/${doc.slug}`,
                    },
                    {
                      title: `${doc.title || "Untitled"} (ES)`,
                      href: `/es/blog/${doc.slug}`,
                    },
                    { title: "Blog index", href: "/blog" },
                  ]
                : [],
            }),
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
