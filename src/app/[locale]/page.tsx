import { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import JsonLd from "@/components/Common/JsonLd";
import About from "@/components/portfolio/About";
import BlogSection from "@/components/portfolio/BlogSection";
import Contact from "@/components/portfolio/Contact";
import Experience from "@/components/portfolio/Experience";
import Hero from "@/components/portfolio/Hero";
import Projects from "@/components/portfolio/Projects";
import Skills from "@/components/portfolio/Skills";
import Stats from "@/components/portfolio/Stats";
import { isValidLocale } from "@/config/i18n";
import { TWITTER_HANDLE } from "@/config/site";
import { getProfileCardAlt, profileCardPath } from "@/lib/og/profile-card";
import {
  generateLocalizedUrl,
  getLocaleCode,
  generateAlternates,
} from "@/lib/seo";
import { buildHomeGraph } from "@/lib/structured-data";

export const revalidate = 60;

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });

  return {
    title: t("meta.title"),
    description: t("meta.description"),
    keywords: t.raw("meta.keywords"),
    openGraph: {
      title: t("meta.title"),
      description: t("meta.description"),
      type: "website",
      siteName: "Alanis Dev",
      locale: getLocaleCode(locale),
      url: generateLocalizedUrl(locale, "/"),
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
    alternates: generateAlternates(locale, "/"),
  };
}

export default async function Home({ params }: HomePageProps) {
  const { locale } = await params;
  // Pins the request locale so the section components' getTranslations()
  // calls stay correct if this route ever renders statically
  setRequestLocale(locale);

  return (
    <>
      {/* WebSite + ProfilePage + Person, one graph with locale-stable @ids */}
      {isValidLocale(locale) && <JsonLd data={buildHomeGraph(locale)} />}

      <Hero />
      <Stats />
      <About />
      <Experience />
      <Projects />
      <Skills />
      <BlogSection locale={locale} />
      <Contact />
    </>
  );
}
