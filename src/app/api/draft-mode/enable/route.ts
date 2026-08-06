import { defineEnableDraftMode } from "next-sanity/draft-mode";
import { readToken } from "@/sanity/env.server";
import { client } from "@/sanity/lib/client";

/**
 * Entry point the Presentation tool calls to turn on draft mode.
 *
 * The handler validates the single-use preview URL secret that Presentation
 * appends before it sets the draft cookie, so this route cannot be used to
 * expose unpublished content by simply visiting it. Without a read token there
 * is no way to validate that secret, so the route stays closed.
 */
export async function GET(request: Request): Promise<Response> {
  if (!readToken) {
    return new Response("Draft mode is not configured", { status: 401 });
  }

  const { GET: enableDraftMode } = defineEnableDraftMode({
    client: client.withConfig({ token: readToken }),
  });

  return enableDraftMode(request);
}
