/**
 * Contact details shown on the portfolio (Contact section, footer, form
 * fallback link, default mail recipient).
 *
 * Deliberately literals, not `siteConfig`: `siteConfig.contact.email` and the
 * social URLs are overridable through NEXT_PUBLIC_* variables, and an
 * environment that sets them to another address would silently change the
 * portfolio copy, which is final.
 */
export const PORTFOLIO_CONTACT = {
  email: "emmanuel@alanis.dev",
  github: "https://github.com/Ealanisln",
  linkedin: "https://www.linkedin.com/in/ealanis/",
} as const;
