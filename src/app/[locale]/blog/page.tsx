import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { stegaClean } from "next-sanity";
import Posts from "@/components/Blog/Posts";
import Breadcrumb from "@/components/Common/Breadcrumb";
import BreadcrumbJsonLd from "@/components/Common/BreadcrumbJsonLd";
import { SITE_URL, TWITTER_HANDLE } from "@/config/site";
import { generateAlternates, generateLocalizedUrl } from "@/lib/seo";
import { safeFetch } from "@/sanity/lib/client";
import { localizePost } from "@/sanity/lib/i18n";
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
          url: "/og-alanis-web-dev.jpg",
          width: 1200,
          height: 630,
          alt: t("meta.title"),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("meta.title"),
      description: t("meta.description"),
      images: ["/og-alanis-web-dev.jpg"],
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

async function getData(locale: string): Promise<SimpleBlogCard[]> {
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
    .map((post) => localizePost(post, locale))
    .filter((post) => post !== null) as SimpleBlogCard[];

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

  const data: SimpleBlogCard[] = await getData(locale);

  // Create structured data for the blog listing
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    headline: t("meta.title"),
    description: t("meta.description"),
    url: generateLocalizedUrl(locale, "/blog"),
    inLanguage: locale === "en" ? "en-US" : "es-ES",
    author: {
      "@type": "Person",
      name: "Alanis Dev",
      url: generateLocalizedUrl(locale, "/"),
    },
    publisher: {
      "@type": "Organization",
      name: "Alanis Dev",
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/images/logo.png`,
      },
    },
    // Structured data is never rendered as editable text, so every CMS-sourced
    // value here is stega-cleaned — matching the [slug] route. Skipping this
    // emits invisible characters into JSON-LD and into schema.org URLs whenever
    // draft mode is on.
    blogPosts: data.map((post) => ({
      "@type": "BlogPosting",
      headline: stegaClean(post.title),
      url: generateLocalizedUrl(
        locale,
        `/blog/${stegaClean(post.slug?.current) || ""}`,
      ),
      dateModified: stegaClean(post._updatedAt),
      datePublished: stegaClean(post.publishedAt),
      inLanguage: locale === "en" ? "en-US" : "es-ES",
      author: {
        "@type": "Person",
        name: stegaClean(post.author?.name) || "Alanis Dev",
      },
    })),
  };

  // Breadcrumb items for structured data
  const breadcrumbItems = [
    { name: tNav("home"), url: generateLocalizedUrl(locale, "/") },
    { name: t("title"), url: generateLocalizedUrl(locale, "/blog") },
  ];

  return (
    <>
      {/* Add JSON-LD structured data */}
      <script
        type="application/ld+json"
        // Post titles/authors are CMS-sourced; escape < so a value like
        // "</script>" cannot break out of the inline script block
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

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
