import { feedResponse } from "@/lib/discovery/feed";

// Prerendered and refreshed hourly; /api/revalidate can refresh it sooner.
// Must stay a literal: Next reads route segment config statically.
export const revalidate = 3600;

export function GET() {
  return feedResponse("es");
}
