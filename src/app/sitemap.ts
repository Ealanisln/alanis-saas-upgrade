import { MetadataRoute } from "next";
import { stegaClean } from "next-sanity";
import { locales } from "@/config/i18n";
import { generateAlternates } from "@/lib/seo";
import { safeFetch } from "@/sanity/lib/client";

// Type for sitemap post data from GROQ query
interface SitemapPost {
  slug: string | null;
  _updatedAt: string;
}

// Function to fetch all blog posts. defined(slug.current) keeps a post saved
// without a slug from producing a /blog/null URL
async function getAllPosts(): Promise<SitemapPost[]> {
  const query = `
    *[_type == 'post' && defined(slug.current)] {
      "slug": slug.current,
      _updatedAt
    }
  `;
  return safeFetch(query) as Promise<SitemapPost[]>;
}

type SitemapEntry = MetadataRoute.Sitemap[number];

/**
 * One entry per locale for a path, each listing the en, es and x-default
 * alternates. URLs come from generateAlternates so the sitemap can never
 * disagree with the canonical tags the pages emit.
 */
function localizedEntries(
  path: string,
  fields: Omit<SitemapEntry, "url" | "alternates">,
): MetadataRoute.Sitemap {
  return locales.map((locale) => {
    const { canonical, languages } = generateAlternates(locale, path);
    return { url: canonical, ...fields, alternates: { languages } };
  });
}

function toValidDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getAllPosts();

  const blogEntries: MetadataRoute.Sitemap = [];
  let newestPostUpdate: Date | undefined;

  posts.forEach((post: SitemapPost) => {
    // Defence in depth. This route reaches Sanity through the now draft-aware
    // safeFetch, so in principle a stega payload could arrive here. Verified
    // against the live API that it does not today — stega's default filter
    // skips slugs and ISO dates — but a sitemap is machine-consumed output
    // where an invisible character would poison a URL, and an encoded date
    // would throw RangeError when Next serialises lastModified.
    const slug = stegaClean(post.slug);
    if (!slug) return;

    const lastModified = toValidDate(stegaClean(post._updatedAt));
    if (
      lastModified &&
      (!newestPostUpdate || lastModified > newestPostUpdate)
    ) {
      newestPostUpdate = lastModified;
    }

    blogEntries.push(
      ...localizedEntries(`/blog/${slug}`, {
        // Omitted rather than faked when Sanity gives no usable date
        ...(lastModified && { lastModified }),
        changeFrequency: "weekly",
        priority: 0.8,
      }),
    );
  });

  const staticPages: MetadataRoute.Sitemap = [
    // The home pages have no real modification source. A per-request
    // `new Date()` changes on every fetch and teaches crawlers to distrust
    // lastmod, so it is left out
    ...localizedEntries("/", { changeFrequency: "monthly", priority: 1.0 }),
    // The blog index changes when a post does
    ...localizedEntries("/blog", {
      ...(newestPostUpdate && { lastModified: newestPostUpdate }),
      changeFrequency: "weekly",
      priority: 0.9,
    }),
  ];

  return [...staticPages, ...blogEntries];
}
