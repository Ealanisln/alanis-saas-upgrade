import "server-only";

/**
 * Server-only Sanity configuration.
 *
 * `readToken` is a Viewer-scoped Sanity token used to read drafts while Next.js
 * draft mode is active. It lives here rather than in `env.ts` because `env.ts`
 * is imported by `sanity.config.ts`, which the `'use client'` Studio page pulls
 * in — putting the token there would place it in the client module graph.
 *
 * The `server-only` import above turns that boundary into a build error rather
 * than a naming convention: the token is not `NEXT_PUBLIC_` prefixed, so Next
 * already replaces it with `undefined` in browser bundles, but nothing enforced
 * that. Now any client-side import of this module fails the build outright.
 *
 * Absent in CI, which is fine: the draft client is simply never selected.
 * See src/sanity/lib/client.ts.
 */
export const readToken = process.env.SANITY_API_READ_TOKEN || "";
