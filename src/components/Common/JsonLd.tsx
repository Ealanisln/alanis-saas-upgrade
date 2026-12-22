import { serializeJsonLd } from "@/lib/structured-data";

interface JsonLdProps {
  /** A schema.org node or graph, from the builders in lib/structured-data */
  data: unknown;
}

/**
 * Emits one JSON-LD script. The only place structured data is written into
 * the page: serializeJsonLd escapes `<`, so CMS-sourced values (post titles,
 * descriptions) cannot break out of the script element.
 */
export default function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
