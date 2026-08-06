import { draftMode } from "next/headers";

/**
 * Turn draft mode off and return to the public site.
 *
 * `previewMode.disable` exists in sanity 6.x but is marked
 * "@deprecated - this API is not yet implemented", so it is not wired into
 * sanity.config.ts and this route is hand-rolled. Clearing the cookie needs no
 * secret — leaving preview is never a privileged action.
 */
export async function GET(request: Request): Promise<Response> {
  const draft = await draftMode();
  draft.disable();

  const { searchParams, origin } = new URL(request.url);
  const target = searchParams.get("redirect");

  // Resolve first, then compare origins — do NOT pattern-match the raw string.
  // `searchParams.get` percent-decodes, and the WHATWG URL parser then folds
  // backslashes into slashes and strips C0/whitespace, so prefix checks like
  // `startsWith("/") && !startsWith("//")` are bypassable: "/\evil.com" and
  // "/%09/evil.com" both survive them and resolve to https://evil.com/.
  // Resolving against our own origin and rejecting anything that lands
  // elsewhere is normalization-proof.
  let destination = "/";
  if (target) {
    try {
      const resolved = new URL(target, origin);
      if (resolved.origin === origin) {
        destination = resolved.pathname + resolved.search + resolved.hash;
      }
    } catch {
      // Unparseable target — fall through to "/"
    }
  }

  return Response.redirect(new URL(destination, origin), 307);
}
