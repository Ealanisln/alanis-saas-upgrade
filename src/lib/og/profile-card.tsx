import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { defaultLocale, isValidLocale, type Locale } from "@/config/i18n";
import { DEFAULT_SITE_URL } from "@/config/site";
import enPortfolio from "../../../messages/en/portfolio.json";
import esPortfolio from "../../../messages/es/portfolio.json";

/**
 * The social preview image for the home and blog index pages: the site's
 * hero (without its dot grid), reduced to what reads at thumbnail size. Left, the availability pill,
 * the name and the role; right, the terminal card. Colors, radii and shadows
 * are the light-mode tokens from DESIGN.md; all text is the hero copy from
 * the message files, verbatim.
 */

export const PROFILE_CARD_SIZE = { width: 1200, height: 630 };

/** Same commands, in the same order, as the hero terminal */
const TERMINAL_COMMANDS = [
  "whoami",
  "cat stack.txt",
  "./status --production",
] as const;

const HERO_COPY = {
  en: enPortfolio.hero,
  es: esPortfolio.hero,
} satisfies Record<Locale, typeof enPortfolio.hero>;

export interface ProfileCardCopy {
  badge: string;
  badgeZone: string;
  name: string;
  role: string;
  termUser: string;
  /** Output lines under each command, in TERMINAL_COMMANDS order */
  termOutput: [string[], string[], string[]];
  /** Host shown in the corner, without the protocol */
  host: string;
}

export function getProfileCardCopy(locale: Locale): ProfileCardCopy {
  const hero = HERO_COPY[locale] ?? HERO_COPY[defaultLocale];

  return {
    badge: hero.badge,
    badgeZone: hero.badgeZone,
    name: hero.name,
    role: hero.role,
    termUser: hero.termUser,
    termOutput: [[hero.term1], [hero.term2a, hero.term2b], [hero.term3]],
    host: new URL(DEFAULT_SITE_URL).host,
  };
}

/** Site path of the image for a locale, as used in og:image */
export function profileCardPath(locale: string): string {
  return `/og/profile-${isValidLocale(locale) ? locale : defaultLocale}.png`;
}

/** Alt text for the image: the name and role, as the image shows them */
export function getProfileCardAlt(locale: string): string {
  const { name, role } = getProfileCardCopy(
    isValidLocale(locale) ? locale : defaultLocale,
  );
  return `${name} — ${role}`;
}

const FONT_DIR = join(process.cwd(), "src/assets/fonts");

async function loadFonts() {
  const [geistMedium, geistSemiBold, geistBold, monoMedium] = await Promise.all(
    [
      "Geist-Medium.ttf",
      "Geist-SemiBold.ttf",
      "Geist-Bold.ttf",
      "JetBrainsMono-Medium.ttf",
    ].map((file) => readFile(join(FONT_DIR, file))),
  );

  return [
    { name: "Geist", data: geistMedium, weight: 500 as const },
    { name: "Geist", data: geistSemiBold, weight: 600 as const },
    { name: "Geist", data: geistBold, weight: 700 as const },
    { name: "JetBrains Mono", data: monoMedium, weight: 500 as const },
  ];
}

// Light-mode tokens from DESIGN.md
const C = {
  bg: "#F7F8FA",
  card: "#FFFFFF",
  ink: "#16181D",
  ink2: "#3D4453",
  ink3: "#5B6270",
  ink4: "#9AA3B2",
  line2: "#DCE0E8",
  accent: "#1D4ED8",
  green: "#16A34A",
  termBg: "#0F1115",
  termHeader: "#171A21",
  termLine: "#262B36",
  termPrompt: "#5B8AF5",
  termText: "#F2F4F8",
  termMuted: "#7A8397",
  termStatus: "#34D399",
};

export function ProfileCard({ copy }: { copy: ProfileCardCopy }) {
  return (
    <div
      style={{
        display: "flex",
        position: "relative",
        width: "100%",
        height: "100%",
        // The hero's white to off-white fade: the one gradient DESIGN.md allows
        backgroundImage: `linear-gradient(to bottom, ${C.card}, ${C.bg})`,
        fontFamily: "Geist",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: "0 72px",
        }}
      >
        {/* Identity */}
        <div style={{ display: "flex", flexDirection: "column", width: 540 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              alignSelf: "flex-start",
              border: `1px solid ${C.line2}`,
              borderRadius: 999,
              backgroundColor: C.card,
              padding: "11px 20px 11px 17px",
              fontFamily: "JetBrains Mono",
              fontSize: 16,
              letterSpacing: "0.07em",
            }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 999,
                backgroundColor: C.green,
                boxShadow: "0 0 0 4px rgba(22,163,74,0.15)",
                marginRight: 13,
              }}
            />
            <div style={{ color: C.ink2, textTransform: "uppercase" }}>
              {copy.badge}
            </div>
            <div
              style={{
                width: 1,
                height: 16,
                backgroundColor: C.line2,
                margin: "0 13px",
              }}
            />
            <div style={{ color: C.ink4 }}>{copy.badgeZone}</div>
          </div>

          <div
            style={{
              marginTop: 34,
              fontSize: 76,
              fontWeight: 700,
              lineHeight: 1.04,
              letterSpacing: "-0.03em",
              color: C.ink,
            }}
          >
            {copy.name}
          </div>

          <div
            style={{
              marginTop: 18,
              fontSize: 34,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              color: C.accent,
            }}
          >
            {copy.role}
          </div>

          <div
            style={{
              marginTop: 44,
              fontSize: 24,
              fontWeight: 500,
              color: C.ink3,
            }}
          >
            {copy.host}
          </div>
        </div>

        {/* Terminal card: always dark, as on the site */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 492,
            borderRadius: 14,
            border: `1px solid ${C.termLine}`,
            backgroundColor: C.termBg,
            boxShadow: "0 24px 48px rgba(22,24,29,0.18)",
            overflow: "hidden",
            fontFamily: "JetBrains Mono",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: C.termHeader,
              borderBottom: `1px solid ${C.termLine}`,
              padding: "15px 20px",
            }}
          >
            {["#F87171", "#FBBF24", "#34D399"].map((color) => (
              <div
                key={color}
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 999,
                  backgroundColor: color,
                  marginRight: 9,
                }}
              />
            ))}
            <div style={{ marginLeft: 4, fontSize: 14, color: C.termMuted }}>
              {copy.termUser}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "22px 26px 28px",
              fontSize: 15,
              lineHeight: 2.05,
            }}
          >
            {TERMINAL_COMMANDS.map((command, index) => (
              <div
                key={command}
                style={{ display: "flex", flexDirection: "column" }}
              >
                <div style={{ display: "flex" }}>
                  <div style={{ color: C.termPrompt, marginRight: 10 }}>$</div>
                  <div style={{ color: "#C4CAD6" }}>{command}</div>
                </div>
                {copy.termOutput[index].map((line) => (
                  <div key={line} style={{ display: "flex" }}>
                    {index === TERMINAL_COMMANDS.length - 1 && (
                      <div style={{ color: C.termStatus, marginRight: 10 }}>
                        ●
                      </div>
                    )}
                    <div style={{ color: C.termText }}>{line}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export async function renderProfileCard(locale: Locale) {
  return new ImageResponse(<ProfileCard copy={getProfileCardCopy(locale)} />, {
    ...PROFILE_CARD_SIZE,
    fonts: await loadFonts(),
  });
}
