// src/components/Blog/PortableText.tsx
import React from "react";
import Image from "next/image";
import { PortableTextComponents } from "@portabletext/react";
import { stegaClean } from "next-sanity";
import { urlFor } from "@/sanity/lib/client";
import CodeBlock from "./CodeBlock";

// Sanity image asset ids end in "-<width>x<height>-<format>"; reading the size
// from the id reserves the right box before the image loads
function imageDimensions(assetRef: string): { width: number; height: number } {
  const match = /-(\d+)x(\d+)-[a-z0-9]+$/i.exec(assetRef);
  return match
    ? { width: Number(match[1]), height: Number(match[2]) }
    : { width: 800, height: 600 };
}

export const portableTextComponents: PortableTextComponents = {
  types: {
    code: ({ value }) => <CodeBlock value={value} />,
    myCodeField: ({ value }) => <CodeBlock value={value} />,
    image: ({ value }) => {
      // The post query returns body images as asset references (`asset._ref`),
      // not resolved documents, so the URL is built from the reference — which
      // also applies the editor's crop and hotspot
      if (!value?.asset?._ref) {
        return null;
      }
      const { width, height } = imageDimensions(value.asset._ref);
      return (
        <Image
          src={urlFor(value).width(1600).fit("max").auto("format").url()}
          alt={typeof value.alt === "string" ? stegaClean(value.alt) : ""}
          width={width}
          height={height}
          className="my-4 rounded-lg"
          style={{
            width: "100%",
            height: "auto",
          }}
        />
      );
    },
  },
  block: {
    h1: ({ children }) => (
      <h1 className="mt-8 mb-4 text-4xl font-bold">{children}</h1>
    ),
    h2: ({ children }) => (
      <h2 className="mt-8 mb-4 text-3xl font-bold">{children}</h2>
    ),
    h3: ({ children }) => (
      <h3 className="mt-6 mb-4 text-2xl font-bold">{children}</h3>
    ),
    h4: ({ children }) => (
      <h4 className="mt-6 mb-4 text-xl font-bold">{children}</h4>
    ),
    normal: ({ children }) => (
      <p className="mb-4 leading-relaxed">{children}</p>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-6 border-l-4 border-gray-300 pl-4 text-gray-700 italic dark:text-gray-300">
        {children}
      </blockquote>
    ),
  },
  marks: {
    link: ({ children, value }) => {
      const href = value.href || "";
      const isSafe = /^(https?:\/\/|\/|mailto:)/.test(href);
      if (!isSafe) return <>{children}</>;
      const isExternal = !href.startsWith("/");
      return (
        <a
          href={href}
          rel={isExternal ? "noreferrer noopener" : undefined}
          className="text-blue-600 hover:underline dark:text-blue-400"
          target={isExternal ? "_blank" : undefined}
        >
          {children}
        </a>
      );
    },
    code: ({ children }) => (
      <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-sm dark:bg-gray-800">
        {children}
      </code>
    ),
  },
  list: {
    bullet: ({ children }) => (
      <ul className="my-4 list-disc space-y-2 pl-6">{children}</ul>
    ),
    number: ({ children }) => (
      <ol className="my-4 list-decimal space-y-2 pl-6">{children}</ol>
    ),
  },
  listItem: {
    bullet: ({ children }) => <li>{children}</li>,
    number: ({ children }) => <li>{children}</li>,
  },
};
