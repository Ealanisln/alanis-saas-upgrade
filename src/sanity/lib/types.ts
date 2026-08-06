/**
 * TypeScript types for Sanity documents
 */

import type { PortableTextBlock } from "@portabletext/types";

/**
 * Internationalized field structure
 */
export interface I18nValue<T = string> {
  _key?: string;
  language?: string;
  value: T;
}

/**
 * Sanity image structure
 */
export interface SanityImage {
  _type: "image";
  asset: {
    _ref: string;
    _type: "reference";
  };
  alt?: string;
  hotspot?: {
    x: number;
    y: number;
    height: number;
    width: number;
  };
  crop?: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
}

/**
 * Sanity slug structure
 */
export interface SanitySlug {
  _type: "slug";
  current: string;
}

/**
 * Base Sanity document
 */
export interface SanityDocument {
  _id: string;
  _type: string;
  _createdAt: string;
  _updatedAt: string;
  _rev: string;
}

/**
 * Author document
 */
export interface SanityAuthor extends SanityDocument {
  _type: "author";
  name: string;
  slug: SanitySlug;
  image?: SanityImage;
  bio?: I18nValue<string>[];
}

/**
 * Category document
 */
export interface SanityCategory extends SanityDocument {
  _type: "category";
  title: I18nValue<string>[];
  slug: SanitySlug;
  description?: I18nValue<string>[];
}

/**
 * Author as the blog GROQ queries actually return it.
 *
 * The two blog queries dereference the author into different shapes:
 * the index projects `author->{_id, name}` (an object), while the post detail
 * projects `"author": author->name` (a bare string). Both reach localizePost,
 * so it passes the value through untouched and each consumer narrows on typeof.
 * A raw `{_ref}` only survives when a query forgets to dereference.
 */
export type ProjectedAuthor = string | { _id?: string; name?: string };

/**
 * Post document
 */
export interface SanityPost extends SanityDocument {
  _type: "post";
  title: I18nValue<string>[];
  slug: SanitySlug;
  author?:
    | {
        _ref: string;
        _type: "reference";
      }
    | ProjectedAuthor;
  mainImage?: SanityImage;
  categories?: Array<{
    _ref: string;
    _type: "reference";
  }>;
  publishedAt?: string;
  smallDescription?: I18nValue<string>[];
  body?: I18nValue<PortableTextBlock[]>[];
  seoTitle?: I18nValue<string>[];
  seoDescription?: I18nValue<string>[];
}

/**
 * Localized post (after i18n transformation)
 */
export interface LocalizedPost {
  _id: string;
  _type: string;
  _createdAt: string;
  _updatedAt: string;
  title: string;
  slug: SanitySlug;
  author?: ProjectedAuthor;
  mainImage?: SanityImage;
  categories?: SanityCategory[];
  publishedAt?: string;
  smallDescription: string;
  body: PortableTextBlock[];
  seoTitle?: string;
  seoDescription?: string;
}

/**
 * Localized category (after i18n transformation)
 */
export interface LocalizedCategory {
  _id: string;
  _type: string;
  _createdAt: string;
  _updatedAt: string;
  title: string;
  slug: SanitySlug;
  description?: string;
}

/**
 * Localized author (after i18n transformation)
 */
export interface LocalizedAuthor {
  _id: string;
  _type: string;
  _createdAt: string;
  _updatedAt: string;
  name: string;
  slug: SanitySlug;
  image?: SanityImage;
  bio?: string;
}
