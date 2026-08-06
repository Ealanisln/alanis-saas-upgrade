export const apiVersion =
  process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2024-01-14";

// Use fallback values for CI builds - will fail gracefully at runtime if actually used
export const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";

export const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "";

export const useCdn = false;

// NOTE: this module is isomorphic — sanity.config.ts imports it, and the
// 'use client' Studio page imports that. Keep it free of secrets.
// SANITY_API_READ_TOKEN lives in ./env.server.ts behind a `server-only` guard.

// Helper to check if Sanity is properly configured
export function isSanityConfigured(): boolean {
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;

  // Check that values exist and are not CI placeholder values
  return Boolean(
    projectId &&
    dataset &&
    projectId !== "ci-placeholder" &&
    !projectId.includes("placeholder"),
  );
}
