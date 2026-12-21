import { cache } from "react";
import { safeFetchSingle } from "@/sanity/lib/client";
import { postDetailQuery } from "@/sanity/lib/queries";
import type { SanityPost } from "@/sanity/lib/types";

/**
 * Single loader for the post detail route.
 *
 * `generateMetadata` and the page body both need the same document. React
 * `cache()` memoizes per request on the `slug` argument, so the second caller
 * reuses the first caller's promise instead of issuing another Sanity query.
 *
 * The memo is request-scoped, never cross-request: `safeFetchSingle` still
 * resolves the draft or published client through `getSanityClient()` on every
 * request, so draft mode and the Presentation perspective keep working.
 * The result is returned raw (stega payload intact in draft mode) — each
 * consumer decides what to `stegaClean`.
 */
export const getPost = cache((slug: string): Promise<SanityPost | null> =>
  safeFetchSingle<SanityPost>(postDetailQuery, { slug }),
);
