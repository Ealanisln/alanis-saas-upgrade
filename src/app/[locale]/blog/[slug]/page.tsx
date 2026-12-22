// app/blog/[slug]/page.tsx
import Image from "next/image";
import { notFound } from "next/navigation";
import { PortableText } from "@portabletext/react";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createDataAttribute, stegaClean } from "next-sanity";
import { portableTextComponents } from "@/components/Blog/PortableText";
import BreadcrumbJsonLd from "@/components/Common/BreadcrumbJsonLd";
import { SITE_URL, TWITTER_HANDLE } from "@/config/site";
import { generateAlternates, generateLocalizedUrl } from "@/lib/seo";
import { STUDIO_BASE_PATH } from "@/sanity/constants";
import { urlFor } from "@/sanity/lib/client";
import { localizePost, resolveAuthorName } from "@/sanity/lib/i18n";
import { getPost } from "./get-post";

export const revalidate = 300;

// Generate metadata for this page
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
  // Await params since it's a Promise in Next.js 15
  const { slug, locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });

  // Shared with the page body through the request-scoped cache in get-post.ts
  const rawPost = await getPost(slug);

  // If no post found, return default metadata
  if (!rawPost) {
    return {
      title: "Post not found",
      description: "The requested blog post could not be found",
      // Clears the layout's "index, follow" so the 404 carries only the
      // noindex tag Next adds by itself, in the HTML and after hydration
      robots: null,
    };
  }

  // Localize the post
  const post = localizePost(rawPost, locale);

  // Handle null post (shouldn't happen if rawPost exists, but satisfy TypeScript)
  if (!post) {
    return {
      title: "Post not found",
      description: "The requested blog post could not be found",
      // Clears the layout's "index, follow" so the 404 carries only the
      // noindex tag Next adds by itself, in the HTML and after hydration
      robots: null,
    };
  }

  // Get the post image URL
  const _imageUrl = post.mainImage
    ? urlFor(post.mainImage).width(1200).height(630).url()
    : "/opengraph-image";

  // Metadata is never rendered as editable text, so strip stega from every
  // value here — invisible characters would otherwise leak into <title>,
  // meta descriptions and OG tags while previewing
  const description =
    typeof post.smallDescription === "string"
      ? stegaClean(post.smallDescription)
      : t("meta.description");
  const title =
    typeof post.title === "string" ? stegaClean(post.title) : "Untitled";

  const postUrl = generateLocalizedUrl(locale, `/blog/${slug}`);
  // Same prefix rule as the page itself: English unprefixed, Spanish under
  // /es. A /en/... URL would answer with a redirect
  const ogImageUrl = generateLocalizedUrl(
    locale,
    `/blog/${slug}/opengraph-image`,
  );

  return {
    // Bare title: the locale layout's "%s | Alanis Dev" template adds the
    // only suffix
    title,
    description,
    alternates: generateAlternates(locale, `/blog/${slug}`),
    openGraph: {
      title,
      description,
      type: "article",
      siteName: "Alanis Dev",
      locale: locale === "en" ? "en_US" : "es_ES",
      url: postUrl,
      publishedTime: stegaClean(post.publishedAt) || new Date().toISOString(),
      authors: [resolveAuthorName(post.author, "Alanis Dev")],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
      creator: TWITTER_HANDLE,
    },
  };
}

// Define the page component
export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  // Await params since it's a Promise in Next.js 15
  const { slug, locale } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const tNav = await getTranslations({ locale, namespace: "navigation" });

  // Same cached loader as generateMetadata: one Sanity round-trip per request
  const rawPost = await getPost(slug);

  // Return 404 if post not found
  if (!rawPost) {
    notFound();
  }

  // Localize the post
  const post = localizePost(rawPost, locale);

  // Handle null post (shouldn't happen if rawPost exists, but satisfy TypeScript)
  if (!post) {
    notFound();
  }

  // `title` keeps its stega payload because it is rendered as editable text —
  // that payload is what makes the <h1> clickable in the Presentation tool.
  // Anything that parses, serializes or embeds the value uses the clean twin.
  const title = typeof post.title === "string" ? post.title : "Untitled";
  const description =
    typeof post.smallDescription === "string"
      ? post.smallDescription
      : t("meta.description");
  const cleanTitle = stegaClean(title);
  const cleanDescription = stegaClean(description);

  // Structured data falls back to the site-level author on purpose: every
  // post on this single-author site is published by "Alanis Dev" (the same
  // default the blog index JSON-LD and the root layout metadata use), so a
  // post without an author reference still gets a truthful schema.org author.
  const authorName = resolveAuthorName(post.author, "Alanis Dev");

  // Byline shown in the header, matching the index cards ("date · Author").
  // Unlike the JSON-LD value this is rendered as editable text, so it keeps
  // its stega payload; the clean twin only decides whether there is a name
  // to show at all. No fallback here: without an author the date stands alone.
  const rawAuthor =
    typeof post.author === "string" ? post.author : post.author?.name;
  const bylineAuthor = resolveAuthorName(post.author, "") ? rawAuthor : "";

  // Ensure body is properly extracted (it should be an array of blocks, not an i18n object)
  // If it's still an i18n object structure, try to extract the value
  let body: unknown = post.body;
  if (
    body &&
    !Array.isArray(body) &&
    typeof body === "object" &&
    "value" in body
  ) {
    body = (body as { value: unknown }).value;
  }
  const bodyBlocks = Array.isArray(body) ? body : [];

  // Format date for display and structured data. Must be stega-cleaned first:
  // new Date() on a stega-tagged string yields Invalid Date
  const publishedAt = stegaClean(post.publishedAt);
  const publishDate = publishedAt
    ? new Date(publishedAt).toISOString()
    : new Date().toISOString();
  const formattedDate = publishedAt
    ? new Date(publishedAt).toLocaleDateString(
        locale === "en" ? "en-US" : "es-ES",
        {
          year: "numeric",
          month: "long",
          day: "numeric",
        },
      )
    : "";

  // Create structured data for Google
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: cleanTitle,
    image: post.mainImage
      ? urlFor(post.mainImage).width(1200).height(630).url()
      : `${SITE_URL}/opengraph-image`,
    datePublished: publishDate,
    dateModified: publishDate,
    inLanguage: locale === "en" ? "en-US" : "es-ES",
    author: {
      "@type": "Person",
      name: authorName,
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
    description: cleanDescription,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": generateLocalizedUrl(locale, `/blog/${slug}`),
    },
  };

  // Breadcrumb items for structured data
  const breadcrumbItems = [
    { name: tNav("home"), url: generateLocalizedUrl(locale, "/") },
    { name: t("title"), url: generateLocalizedUrl(locale, "/blog") },
    { name: cleanTitle, url: generateLocalizedUrl(locale, `/blog/${slug}`) },
  ];

  return (
    <>
      {/* Add JSON-LD structured data */}
      <script
        type="application/ld+json"
        // Title/description/author are CMS-sourced; escape < so a value like
        // "</script>" cannot break out of the inline script block
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      {/* Add breadcrumb structured data */}
      <BreadcrumbJsonLd items={breadcrumbItems} />

      <section className="pt-[150px] pb-[120px]">
        <div className="container">
          <div className="-mx-4 flex flex-wrap justify-center">
            <div className="w-full px-4 lg:w-8/12">
              <h1>
                <span className="mb-8 text-3xl leading-tight font-bold text-black sm:text-4xl sm:leading-tight dark:text-white">
                  {title}
                </span>
              </h1>

              {/* Byline: publication date, then the author when there is one */}
              {(formattedDate || bylineAuthor) && (
                <div
                  data-testid="post-byline"
                  className="mt-2 mb-6 text-base text-body-color dark:text-body-color-dark"
                >
                  {formattedDate && (
                    <>
                      {t("publishedOn")} {formattedDate}
                    </>
                  )}
                  {bylineAuthor && (
                    <span>
                      {formattedDate && <> &middot; </>}
                      {bylineAuthor}
                    </span>
                  )}
                </div>
              )}

              {post.mainImage && (
                <Image
                  src={urlFor(post.mainImage).url()}
                  width={800}
                  height={800}
                  alt={cleanTitle}
                  priority
                  className="mt-8 rounded-xl"
                  // Images carry no stega payload, so the overlay needs the
                  // document and field path spelled out to become clickable.
                  // createDataAttribute throws without an id, and a preview
                  // affordance must never be able to take down the page
                  data-sanity={
                    post._id
                      ? createDataAttribute({
                          // Must match the stega studioUrl in
                          // src/sanity/lib/client.ts — createDataAttribute
                          // defaults baseUrl to "/", which would make this
                          // overlay node point somewhere no Studio exists
                          // while every stega-tagged string points at /studio
                          baseUrl: STUDIO_BASE_PATH,
                          id: post._id,
                          type: post._type,
                          path: "mainImage",
                        }).toString()
                      : undefined
                  }
                />
              )}
              <div className="prose prose-xl mt-16 prose-blue dark:prose-invert prose-a:text-primary prose-li:marker:text-primary">
                <PortableText
                  value={bodyBlocks}
                  components={portableTextComponents}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
