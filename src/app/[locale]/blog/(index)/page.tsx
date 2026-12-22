import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { stegaClean } from "next-sanity";
import Posts from "@/components/Blog/Posts";
import Breadcrumb from "@/components/Common/Breadcrumb";
import BreadcrumbJsonLd from "@/components/Common/BreadcrumbJsonLd";
import JsonLd from "@/components/Common/JsonLd";
import { isValidLocale } from "@/config/i18n";
import { TWITTER_HANDLE } from "@/config/site";
import { getProfileCardAlt, profileCardPath } from "@/lib/og/profile-card";
import { generateAlternates, generateLocalizedUrl } from "@/lib/seo";
import { buildBlog } from "@/lib/structured-data";
import { safeFetch } from "@/sanity/lib/client";
import { localizePost, type LocalizationMetadata } from "@/sanity/lib/i18n";
import { SanityPost } from "@/sanity/lib/types";
import { SimpleBlogCard } from "@/types/simple-blog-card";

export const revalidate = 300;

// Generate dynamic metadata based on locale
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });

  return {
    title: t("meta.title"),
    description: t("meta.description"),
    openGraph: {
      title: t("meta.title"),
      description: t("meta.description"),
      type: "website",
      siteName: "Alanis Dev",
      locale: locale === "en" ? "en_US" : "es_ES",
      url: generateLocalizedUrl(locale, "/blog"),
      images: [
        {
          url: profileCardPath(locale),
          width: 1200,
          height: 630,
          alt: getProfileCardAlt(locale),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("meta.title"),
      description: t("meta.description"),
      images: [profileCardPath(locale)],
      creator: TWITTER_HANDLE,
    },
    alternates: generateAlternates(locale, "/blog"),
  };
}

// Prepare Next.js to know which routes already exist
export async function generateStaticParams() {
  // Use safeFetch to handle CI builds without Sanity credentials
  const posts = await safeFetch<string>(
    `*[_type == "post" && defined(slug.current)][].slug.current`,
  );
  // Draft mode is never active at build time, so these are already clean —
  // stegaClean keeps that an invariant rather than an assumption, since a
  // stega-tagged slug here would generate a route that can never be matched
  return posts.map((slug) => ({ slug: stegaClean(slug) }));
}

// A card plus the marker localizePost attaches when a field came from another
// language. Only the JSON-LD reads it, to avoid labelling such a post with the
// route's language.
type BlogListPost = SimpleBlogCard & {
  _localizationMetadata?: LocalizationMetadata;
};

async function getData(locale: string): Promise<BlogListPost[]> {
  const query = `
  *[_type == 'post'] | order(publishedAt desc) {
    _id,
    _updatedAt,
    title,
    slug,
    mainImage,
    smallDescription,
    publishedAt,
    author-> {
      _id,
      name
    }
  }
  `;
  const data = (await safeFetch(query)) as SanityPost[];

  // Localize all posts and filter out nulls
  const localized = data
    .map((post) => localizePost(post, locale, { includeMetadata: true }))
    .filter((post) => post !== null) as BlogListPost[];

  return localized;
}

export default async function Blog({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const tNav = await getTranslations({ locale, namespace: "navigation" });

  const data = await getData(locale);

  // Structured data is never rendered as editable text, so every CMS-sourced
  // value here is stega-cleaned — matching the [slug] route. Skipping this
  // emits invisible characters into JSON-LD and into schema.org URLs whenever
  // draft mode is on.
  const jsonLd = isValidLocale(locale)
    ? buildBlog({
        locale,
        name: t("meta.title"),
        description: t("meta.description"),
        posts: data.map((post) => ({
          slug: stegaClean(post.slug?.current),
          headline: stegaClean(post.title),
          publishedAt: stegaClean(post.publishedAt),
          updatedAt: stegaClean(post._updatedAt),
          inRequestedLanguage: !post._localizationMetadata?.fallbackFields.some(
            (field) => field === "title" || field === "body",
          ),
        })),
      })
    : null;

  // Breadcrumb items for structured data
  const breadcrumbItems = [
    { name: tNav("home"), url: generateLocalizedUrl(locale, "/") },
    { name: t("title"), url: generateLocalizedUrl(locale, "/blog") },
  ];

  return (
    <>
      {/* Blog structured data; JsonLd escapes the CMS-sourced values */}
      {jsonLd && <JsonLd data={jsonLd} />}

      {/* Add breadcrumb structured data */}
      <BreadcrumbJsonLd items={breadcrumbItems} />

      <Breadcrumb pageName={t("title")} description={t("description")} />
      <section className="pt-8 pb-8 md:pt-16 md:pb-16">
        <div className="container mx-auto">
          <div className="-mx-4 flex flex-wrap justify-center">
            <Posts data={data} locale={locale} />
          </div>
        </div>
      </section>
    </>
  );
}
