import { notFound } from "next/navigation";
import { locales, type Locale } from "@/config/i18n";
import { profileCardPath, renderProfileCard } from "@/lib/og/profile-card";

// The social preview image for the home and blog index pages, one per locale:
// /og/profile-en.png and /og/profile-es.png. A route handler with a file
// extension on purpose: paths with a dot skip the locale proxy, so the URL in
// og:image is served directly, with no redirect, and scrapers that look at
// the extension see a PNG. Prerendered at build time: the image depends only
// on the locale and the copy files.
export const dynamic = "force-static";
export const dynamicParams = false;

const LOCALE_BY_NAME = new Map<string, Locale>(
  locales.map((locale) => [profileCardPath(locale).split("/").pop()!, locale]),
);

export function generateStaticParams() {
  return [...LOCALE_BY_NAME.keys()].map((name) => ({ name }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const locale = LOCALE_BY_NAME.get((await params).name);
  if (!locale) notFound();

  return renderProfileCard(locale);
}
