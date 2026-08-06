import { MetadataRoute } from "next";
import { stegaClean } from "next-sanity";
import { locales, defaultLocale, siteConfig } from "@/config/i18n";
import { safeFetch } from "@/sanity/lib/client";

// Type for sitemap post data from GROQ query
interface SitemapPost {
  slug: string;
  _updatedAt: string;
}

// Function to fetch all blog posts
async function getAllPosts(): Promise<SitemapPost[]> {
  const query = `
    *[_type == 'post'] {
      "slug": slug.current,
      _updatedAt
    }
  `;
  return safeFetch(query) as Promise<SitemapPost[]>;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteConfig.url;

  // Get all blog posts
  const posts = await getAllPosts();

  // Create sitemap entries for blog posts for each locale
  const blogEntries: MetadataRoute.Sitemap = [];

  posts.forEach((post: SitemapPost) => {
    // Defence in depth. This route reaches Sanity through the now draft-aware
    // safeFetch, so in principle a stega payload could arrive here. Verified
    // against the live API that it does not today — stega's default filter
    // skips slugs and ISO dates — but a sitemap is machine-consumed output
    // where an invisible character would poison a URL, and an encoded date
    // would throw RangeError when Next serialises lastModified.
    const slug = stegaClean(post.slug);
    const updatedAt = stegaClean(post._updatedAt);

    locales.forEach((locale) => {
      const url =
        locale === defaultLocale
          ? `${baseUrl}/blog/${slug}`
          : `${baseUrl}/${locale}/blog/${slug}`;

      blogEntries.push({
        url,
        lastModified: new Date(updatedAt || new Date()),
        changeFrequency: "weekly" as const,
        priority: 0.8,
        alternates: {
          languages: Object.fromEntries(
            locales.map((loc) => [
              loc,
              loc === defaultLocale
                ? `${baseUrl}/blog/${slug}`
                : `${baseUrl}/${loc}/blog/${slug}`,
            ]),
          ),
        },
      });
    });
  });

  // Static pages with multilingual support
  const routes = [
    { path: "", priority: 1.0, changeFrequency: "monthly" as const },
    { path: "/blog", priority: 0.9, changeFrequency: "weekly" as const },
  ];

  const staticPages: MetadataRoute.Sitemap = [];

  routes.forEach((route) => {
    locales.forEach((locale) => {
      const url =
        locale === defaultLocale
          ? `${baseUrl}${route.path}`
          : `${baseUrl}/${locale}${route.path}`;

      staticPages.push({
        url,
        lastModified: new Date(),
        changeFrequency: route.changeFrequency,
        priority: route.priority,
        alternates: {
          languages: Object.fromEntries(
            locales.map((loc) => [
              loc,
              loc === defaultLocale
                ? `${baseUrl}${route.path}`
                : `${baseUrl}/${loc}${route.path}`,
            ]),
          ),
        },
      });
    });
  });

  // Combine all entries
  return [...staticPages, ...blogEntries];
}
