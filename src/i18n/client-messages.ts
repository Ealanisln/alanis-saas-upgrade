import type { AbstractIntlMessages } from "next-intl";

/**
 * Message namespaces that Client Components read through `useTranslations`.
 *
 * Server Components resolve their strings on the server (`getTranslations`),
 * so only these have to be serialized into the page for the browser. Dotted
 * entries select a nested namespace and leave its siblings on the server.
 *
 * Consumers (keep in sync — `__tests__/client-messages.test.ts` scans the
 * source tree and fails if a `useTranslations` namespace is not covered):
 * - `common`            → Common/Breadcrumb, ui/PageNotFound, blog/error
 * - `blog`              → app/[locale]/blog/error
 * - `portfolio.nav`     → portfolio/Nav
 * - `portfolio.hero`    → portfolio/Terminal
 * - `portfolio.contact` → portfolio/ContactForm
 *
 * A namespace missing here throws MISSING_MESSAGE at runtime in the browser,
 * so when in doubt add it: the cost of an extra entry is a few bytes.
 */
export const CLIENT_MESSAGE_NAMESPACES = [
  "common",
  "blog",
  "portfolio.nav",
  "portfolio.hero",
  "portfolio.contact",
] as const;

const isMessageGroup = (value: unknown): value is AbstractIntlMessages =>
  typeof value === "object" && value !== null;

/**
 * Narrow the full message bag to the namespaces Client Components consume,
 * for `NextIntlClientProvider`. Namespaces absent from `messages` are skipped
 * rather than invented, so a typo surfaces as a missing-message error instead
 * of an empty object that hides it.
 */
export function pickClientMessages(
  messages: AbstractIntlMessages,
  namespaces: readonly string[] = CLIENT_MESSAGE_NAMESPACES,
): AbstractIntlMessages {
  const picked: AbstractIntlMessages = {};

  for (const namespace of namespaces) {
    const path = namespace.split(".");

    let source: unknown = messages;
    for (const segment of path) {
      source = isMessageGroup(source) ? source[segment] : undefined;
    }
    if (source === undefined) continue;

    let target = picked;
    path.forEach((segment, index) => {
      if (index === path.length - 1) {
        target[segment] = source as AbstractIntlMessages[string];
        return;
      }
      const next = target[segment];
      const group: AbstractIntlMessages = isMessageGroup(next) ? next : {};
      target[segment] = group;
      target = group;
    });
  }

  return picked;
}
