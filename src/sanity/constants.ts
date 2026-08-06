/**
 * Where the embedded Studio is mounted.
 *
 * Three places must agree on this or visual editing breaks in ways that are
 * invisible until you click something:
 *  - `basePath` in sanity.config.ts (where the Studio actually serves)
 *  - `stega.studioUrl` in src/sanity/lib/client.ts (where tagged text points)
 *  - `baseUrl` in every `createDataAttribute` call (where tagged nodes point)
 *
 * Isomorphic on purpose: sanity.config.ts is pulled into the client bundle by
 * the 'use client' Studio page, so this file must stay free of secrets.
 */
export const STUDIO_BASE_PATH = "/studio";
