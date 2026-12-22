// ./nextjs-app/sanity/lib/queries.ts

import { groq } from "next-sanity";

// Get all posts
export const postsQuery = groq`*[_type == "post" && defined(slug.current)]{
    _id, title, slug, mainImage
  }`;

// Get a single post by its slug
export const postQuery = groq`*[_type == "post" && slug.current == $slug][0]{ 
    title, mainImage, body
  }`;

// Get all post slugs
export const postPathsQuery = groq`*[_type == "post" && defined(slug.current)][]{
    "params": { "slug": slug.current }
  }`;
// Post detail page (src/app/[locale]/blog/[slug]). One projection serves both
// generateMetadata and the page body: it is the superset of what each needs,
// so a single cached loader can answer both with one round-trip.
export const postDetailQuery = groq`*[_type == "post" && slug.current == $slug][0]{
    _id,
    _type,
    _updatedAt,
    "currentSlug": slug.current,
    title,
    body,
    mainImage,
    smallDescription,
    publishedAt,
    "author": author->name
  }`;

// Featured (latest) + 4 recent posts for the home blog section.
//
// "wordCount" feeds the read-time estimate. It is computed in GROQ so the home
// page receives one number per post instead of the full body text: each text
// block is flattened with pt::text, split on spaces, and the non-empty tokens
// are counted (non-text blocks such as code and images are skipped, exactly as
// pt::text skips them). The body is an internationalized array, so the locale
// is resolved first with the same fallback chain the rest of the site uses:
// requested locale, then English, then the first entry.
export const portfolioPostsQuery = groq`*[_type == "post" && defined(slug.current)]
  | order(coalesce(publishedAt, _createdAt) desc)[0...5]{
    _id,
    _createdAt,
    title,
    slug,
    smallDescription,
    mainImage,
    publishedAt,
    "categories": categories[]->title,
    "wordCount": math::sum(coalesce(
      body[_key == $locale][0].value,
      body[_key == "en"][0].value,
      body[0].value
    )[_type == "block"]{
      "words": count(string::split(pt::text(@), " ")[@ != ""])
    }.words)
  }`;
