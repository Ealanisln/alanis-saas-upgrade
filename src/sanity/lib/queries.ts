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
    "currentSlug": slug.current,
    title,
    body,
    mainImage,
    smallDescription,
    publishedAt,
    "author": author->name
  }`;
