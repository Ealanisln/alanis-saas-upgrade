import { PORTFOLIO_CONTACT } from "@/config/contact";
import { locales, localeConfig, type Locale } from "@/config/i18n";
import { canonicalUrl } from "@/lib/site-origin";
import { DISCOVERY_CACHE_CONTROL, getDiscoveryCopy } from "./copy";
import { fetchDiscoveryPosts, type DiscoveryPost } from "./posts";

/** Posts listed in llms.txt; the feed carries the longer history. */
const MAX_LLMS_POSTS = 20;

// Same files the hero's résumé button serves (src/components/portfolio/Hero.tsx).
const RESUME_PATH: Record<Locale, string> = {
  en: "/assets/Emmanuel-Alanis-Resume.pdf",
  es: "/assets/Emmanuel-Alanis-CV-ES.pdf",
};

/** "02 — Experience" → "Experience": section eyebrows double as headings. */
function sectionTitle(eyebrow: string): string {
  return eyebrow.replace(/^\d+\s*—\s*/, "");
}

/** Collapse to one line: a list entry must not break across lines. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** A llms.txt file-list entry: `- [name](url): notes`. */
function link(name: string, url: string, notes = ""): string {
  const label = oneLine(name).replace(/([[\]])/g, "\\$1");
  const suffix = notes ? `: ${oneLine(notes)}` : "";
  return `- [${label}](${url})${suffix}`;
}

function section(title: string, entries: string[]): string {
  return [`## ${title}`, "", ...entries].join("\n");
}

/**
 * Build the llms.txt profile (https://llmstxt.org) for a locale: an H1, a
 * blockquote summary, free-form detail, then H2 sections of link lists.
 *
 * Every statement about the person is read from the message files; this
 * function only arranges it.
 */
export function buildLlmsTxt(locale: Locale, posts: DiscoveryPost[]): string {
  const { home, portfolio: p } = getDiscoveryCopy(locale);
  const anchor = (id: string) =>
    `${canonicalUrl(locale, locale === "en" ? "/" : "")}#${id}`;
  const otherLocales = locales.filter((other) => other !== locale);

  const intro = [
    `# ${home.meta.title}`,
    `> ${home.meta.description}`,
    p.hero.summary,
    p.about.p1,
    p.about.p2,
    p.about.p3,
    [
      `- ${p.hero.badge} · ${p.hero.badgeZone}`,
      `- ${p.contact.lead} ${p.contact.body}`,
      ...otherLocales.map((other) =>
        link(localeConfig[other].name, canonicalUrl(other, "/llms.txt")),
      ),
    ].join("\n"),
  ];

  const experience = section(
    sectionTitle(p.experience.eyebrow),
    [p.experience.job1, p.experience.vetify, p.experience.job2].map((job) =>
      link(
        `${job.title} · ${job.org}`,
        anchor("experience"),
        `${job.dates}. ${job.desc}`,
      ),
    ),
  );

  const projects = section(
    sectionTitle(p.projects.eyebrow),
    [p.projects.p1, p.projects.vetify, p.projects.p2, p.projects.p3].map(
      (project) => link(project.title, anchor("projects"), project.desc),
    ),
  );

  const skills = section(
    sectionTitle(p.skills.eyebrow),
    p.skills.groups.map((group) =>
      link(group.name, anchor("skills"), group.items.join(", ")),
    ),
  );

  const blog =
    posts.length > 0
      ? section(sectionTitle(p.blog.eyebrow), [
          ...posts
            .slice(0, MAX_LLMS_POSTS)
            .map((post) => link(post.title, post.url, post.description)),
          link(p.blog.viewAll, canonicalUrl(locale, "/blog"), p.blog.intro),
          link("RSS", canonicalUrl(locale, "/feed.xml")),
        ])
      : null;

  const contact = section(sectionTitle(p.contact.eyebrow), [
    link(PORTFOLIO_CONTACT.email, `mailto:${PORTFOLIO_CONTACT.email}`),
    link("GitHub", PORTFOLIO_CONTACT.github),
    link("LinkedIn", PORTFOLIO_CONTACT.linkedin),
    link(p.hero.ctaResume, canonicalUrl("en", RESUME_PATH[locale])),
  ]);

  return `${[...intro, experience, projects, skills, blog, contact]
    .filter((block): block is string => block !== null)
    .join("\n\n")}\n`;
}

/** Response for the /llms.txt (en) and /es/llms.txt route handlers. */
export async function llmsTxtResponse(locale: Locale): Promise<Response> {
  const posts = await fetchDiscoveryPosts(locale);

  return new Response(buildLlmsTxt(locale, posts), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": DISCOVERY_CACHE_CONTROL,
    },
  });
}
