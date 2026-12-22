import type { Metadata } from "next";
import { PageNotFound } from "@/components/ui/PageNotFound";

// A 404 must carry exactly one robots tag. Next adds
// <meta name="robots" content="noindex"> to every 404 response by itself, so
// this file only has to stop the locale layout's "index, follow" from being
// inherited next to it: `null` clears the inherited value without emitting a
// second tag. `absolute` keeps the layout's "%s | Alanis Dev" template from
// appending the site name twice.
export const metadata: Metadata = {
  title: { absolute: "Page Not Found | Alanis Dev" },
  robots: null,
};

export default function NotFound() {
  return <PageNotFound />;
}
