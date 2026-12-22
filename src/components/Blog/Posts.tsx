import React from "react";
import Image from "next/image";
import { stegaClean } from "next-sanity";
import { Link } from "@/lib/navigation";
import { urlFor } from "@/sanity/lib/client";
import { SimpleBlogCard } from "@/types/simple-blog-card";

interface PostsProps {
  data: SimpleBlogCard[];
  locale: string;
}

const Posts = ({ data, locale }: PostsProps) => {
  // Decorate-sort-undecorate: every stega-sensitive value is cleaned exactly
  // once per post, up front, instead of inside the sort comparator (which runs
  // O(n log n) times) and again per row. Sort keys, URLs and alt text use the
  // clean values; only the rendered text below keeps its stega payload, which
  // is what makes it clickable in the preview
  const sortedPosts = data
    .filter((post) => post.slug?.current)
    .map((post) => {
      const updatedAt = new Date(stegaClean(post._updatedAt));
      return {
        post,
        updatedAt,
        sortKey: updatedAt.getTime(),
        slug: stegaClean(post.slug?.current),
        alt: stegaClean(post.title) || "Blog post image",
      };
    })
    .sort((a, b) => b.sortKey - a.sortKey);

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {sortedPosts.map(({ post, updatedAt, slug, alt }) => (
        // The locale-aware Link adds the prefix: none for English, /es for Spanish
        <Link key={post._id} href={`/blog/${slug}`} className="group">
          <article className="relative overflow-hidden rounded-2xl border border-t-border shadow-card transition-shadow duration-150 hover:shadow-card-hover">
            <div className="relative h-48 overflow-hidden">
              <Image
                src={
                  post.mainImage
                    ? urlFor(post.mainImage).url()
                    : "/images/blog/placeholder.jpg"
                }
                alt={alt}
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
                priority={false}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <h3 className="absolute right-4 bottom-3 left-4 text-base font-semibold text-white">
                {post.title}
              </h3>
            </div>
            <div className="p-4">
              <p className="mb-1 font-mono text-xs text-t-muted">
                {updatedAt.toLocaleDateString(
                  locale === "es" ? "es-ES" : "en-US",
                  { year: "numeric", month: "short", day: "numeric" },
                )}
                {post.author?.name && <span> &middot; {post.author.name}</span>}
              </p>
              <p className="line-clamp-2 text-sm text-t-muted">
                {post.smallDescription}
              </p>
            </div>
          </article>
        </Link>
      ))}
    </div>
  );
};

export default Posts;
