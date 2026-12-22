import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import {
  getTranslations,
  getMessages,
  setRequestLocale,
} from "next-intl/server";
import { VisualEditing } from "next-sanity/visual-editing";
import Footer from "@/components/portfolio/Footer";
import Nav from "@/components/portfolio/Nav";
import { SITE_URL, TWITTER_HANDLE } from "@/config/site";
import { pickClientMessages } from "@/i18n/client-messages";
import { routing } from "@/i18n/routing";
import { getProfileCardAlt, profileCardPath } from "@/lib/og/profile-card";
import { generateAlternates, generateLocalizedUrl } from "@/lib/seo";

interface LocaleLayoutProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // Validate locale - return empty metadata for invalid locales
  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    return {};
  }

  const t = await getTranslations({ locale, namespace: "home" });

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("meta.title"),
      template: `%s | Alanis Dev`,
    },
    description: t("meta.description"),
    keywords: t.raw("meta.keywords"),
    authors: [{ name: "Alanis Dev" }],
    creator: "Alanis Dev",
    publisher: "Alanis Dev",
    icons: {
      icon: "/favicon.ico",
      apple: "/apple-icon.png",
    },
    alternates: generateAlternates(locale, "/"),
    openGraph: {
      type: "website",
      locale: locale === "en" ? "en_US" : "es_ES",
      url: generateLocalizedUrl(locale, "/"),
      siteName: "Alanis Dev",
      title: t("meta.title"),
      description: t("meta.description"),
      images: [
        {
          url: profileCardPath(locale),
          width: 1200,
          height: 630,
          alt: getProfileCardAlt(locale),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: t("meta.title"),
      description: t("meta.description"),
      images: [profileCardPath(locale)],
      creator: TWITTER_HANDLE,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;

  // Validate locale - show 404 for invalid locales (e.g., /about being caught as locale='about')
  if (!routing.locales.includes(locale as (typeof routing.locales)[number])) {
    notFound();
  }

  // Enable static rendering
  setRequestLocale(locale);

  // Only the namespaces Client Components read are serialized into the page;
  // everything else is resolved on the server by getTranslations(). The list
  // lives in src/i18n/client-messages.ts and is guarded by its test
  const messages = pickClientMessages(await getMessages({ locale }));

  // Click-to-edit overlays for the Presentation tool. Scoped to draft mode so
  // the public site never ships the overlay bundle. It lives here rather than
  // in the root layout because /studio sits outside [locale] — the Studio must
  // not load the overlay into itself.
  const { isEnabled: isDraftMode } = await draftMode();

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <Nav />
      <main id="top" className="flex-1">
        {children}
      </main>
      <Footer />
      {isDraftMode && <VisualEditing />}
    </NextIntlClientProvider>
  );
}
