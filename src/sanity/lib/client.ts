import { draftMode } from "next/headers";
import {
  createImageUrlBuilder,
  type SanityImageSource,
} from "@sanity/image-url";
import { createClient, type SanityClient, type QueryParams } from "next-sanity";
import {
  apiVersion,
  dataset,
  projectId,
  useCdn,
  isSanityConfigured,
} from "../env";
import { readToken } from "../env.server";

// Create client only if properly configured
const createSanityClient = (): SanityClient => {
  return createClient({
    apiVersion,
    dataset,
    projectId,
    useCdn,
  });
};

// Export client instance
export const client = createSanityClient();

let cachedDraftClient: SanityClient | undefined;

/**
 * Draft-reading twin of `client`, used only inside Next.js draft mode.
 *
 * `perspective: "drafts"` returns unpublished edits, and `stega` embeds
 * invisible source metadata in every returned string so the Presentation tool
 * can map rendered text back to the field that produced it. Stega characters
 * ride along inside ordinary strings, which is harmless for display but breaks
 * any consumer that parses or compares the value — see `stegaClean` usage in
 * the blog routes.
 *
 * Built lazily so that merely importing `urlFor` never constructs a
 * token-bearing client, and so the token is only touched on a genuine
 * draft-mode request.
 *
 * Deliberately NOT exported: `getSanityClient()` is the only intended entry
 * point, and exporting this would let a caller fetch drafts unconditionally,
 * bypassing the draft-mode guard.
 */
function getDraftClient(): SanityClient {
  cachedDraftClient ??= client.withConfig({
    token: readToken,
    perspective: "drafts",
    useCdn: false,
    stega: { enabled: true, studioUrl: "/studio" },
  });
  return cachedDraftClient;
}

/**
 * Pick the draft or published client for the current request.
 *
 * Without a read token there is nothing to authenticate a draft read with, so
 * we skip `draftMode()` entirely — that keeps CI and any non-request context
 * (sitemap generation, unit tests) on the plain published client. The catch is
 * the same safety net for contexts where `next/headers` is unavailable.
 */
export async function getSanityClient(): Promise<SanityClient> {
  if (!readToken) return client;
  try {
    const { isEnabled } = await draftMode();
    return isEnabled ? getDraftClient() : client;
  } catch {
    return client;
  }
}

// Safe fetch wrapper that returns empty array if Sanity is not configured
export async function safeFetch<T>(
  query: string,
  params?: QueryParams,
): Promise<T[]> {
  if (!isSanityConfigured()) {
    console.warn("Sanity is not configured. Returning empty results.");
    return [] as T[];
  }
  try {
    const activeClient = await getSanityClient();
    if (params) {
      return await activeClient.fetch<T[]>(query, params);
    }
    return await activeClient.fetch<T[]>(query);
  } catch (error) {
    console.error("Sanity fetch error:", error);
    return [] as T[];
  }
}

// Safe fetch wrapper for single-item queries (returns null if not found or not configured)
export async function safeFetchSingle<T>(
  query: string,
  params?: QueryParams,
): Promise<T | null> {
  if (!isSanityConfigured()) {
    console.warn("Sanity is not configured. Returning null.");
    return null;
  }
  try {
    const activeClient = await getSanityClient();
    if (params) {
      return await activeClient.fetch<T | null>(query, params);
    }
    return await activeClient.fetch<T | null>(query);
  } catch (error) {
    console.error("Sanity fetch error:", error);
    return null;
  }
}

const builder = createImageUrlBuilder(client);

export function urlFor(source: SanityImageSource) {
  return builder.image(source);
}
