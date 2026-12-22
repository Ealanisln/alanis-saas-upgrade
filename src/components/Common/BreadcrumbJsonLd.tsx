import JsonLd from "@/components/Common/JsonLd";
import {
  buildBreadcrumbList,
  type BreadcrumbItem,
} from "@/lib/structured-data";

interface BreadcrumbJsonLdProps {
  /** In trail order. URLs come from generateLocalizedUrl (200, no redirect) */
  items: BreadcrumbItem[];
}

/**
 * Component that adds BreadcrumbList structured data for SEO
 */
export default function BreadcrumbJsonLd({ items }: BreadcrumbJsonLdProps) {
  return <JsonLd data={buildBreadcrumbList(items)} />;
}
