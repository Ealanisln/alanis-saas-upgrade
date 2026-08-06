import { cookies, draftMode } from "next/headers";
import {
  createImageUrlBuilder,
  type SanityImageSource,
} from "@sanity/image-url";
import { perspectiveCookieName } from "@sanity/preview-url-secret/constants";
import {
  createClient,
  type ClientPerspective,
  type SanityClient,
  type QueryParams,
} from "next-sanity";
import { STUDIO_BASE_PATH } from "../constants";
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

// Keyed by perspective, not a single memo: the perspective is per-request
// (see getSanityClient), so one shared instance would pin whichever value the
// process happened to see first for every later request.
const draftClientsByPerspective = new Map<string, SanityClient>();

/**
 * Draft-reading twin of `client`, used only inside Next.js draft mode.
 *
 * The perspective decides what the editor sees — unpublished drafts, published
 * content, or a release — and `stega` embeds invisible source metadata in every
 * returned string so the Presentation tool can map rendered text back to the
 * field that produced it. Stega characters ride along inside ordinary strings,
 * which is harmless for display but breaks any consumer that parses or compares
 * the value — see `stegaClean` usage in the blog routes.
 *
 * Built lazily so that merely importing `urlFor` never constructs a
 * token-bearing client, and so the token is only touched on a genuine
 * draft-mode request.
 *
 * Deliberately NOT exported: `getSanityClient()` is the only intended entry
 * point, and exporting this would let a caller fetch drafts unconditionally,
 * bypassing the draft-mode guard.
 */
function getDraftClient(perspective: ClientPerspective): SanityClient {
  const key = String(perspective);
  let draftClient = draftClientsByPerspective.get(key);
  if (!draftClient) {
    draftClient = client.withConfig({
      token: readToken,
      perspective,
      useCdn: false,
      stega: { enabled: true, studioUrl: STUDIO_BASE_PATH },
    });
    draftClientsByPerspective.set(key, draftClient);
  }
  return draftClient;
}

/**
 * Pick the draft or published client for the current request.
 *
 * Without a read token there is nothing to authenticate a draft read with, so
 * we skip `draftMode()` entirely — that keeps CI and any non-request context
 * (sitemap generation, unit tests) on the plain published client. The catch is
 * the same safety net for contexts where `next/headers` is unavailable.
 *
 * The perspective comes from a cookie rather than being hard-coded: next-sanity
 * writes it in `defineEnableDraftMode` from the Studio's current selection, and
 * `<VisualEditing />` rewrites it whenever the editor uses Presentation's
 * perspective switcher. Hard-coding "drafts" makes that switcher inert — it
 * re-renders and still shows unpublished content, so an editor can never
 * confirm what the public actually sees.
 */
export async function getSanityClient(): Promise<SanityClient> {
  if (!readToken) return client;
  try {
    const { isEnabled } = await draftMode();
    if (!isEnabled) return client;

    const perspective = (await cookies()).get(perspectiveCookieName)?.value;
    return getDraftClient((perspective as ClientPerspective) || "drafts");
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
