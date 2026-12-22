# Fonts for generated images

Static TrueType files read by `src/lib/og/profile-card.tsx`. The image
renderer (`next/og`) needs the font bytes and cannot use the web fonts that
`next/font` loads for the pages.

| File                       | Family         | Weight |
| -------------------------- | -------------- | ------ |
| `Geist-Medium.ttf`         | Geist          | 500    |
| `Geist-SemiBold.ttf`       | Geist          | 600    |
| `Geist-Bold.ttf`           | Geist          | 700    |
| `JetBrainsMono-Medium.ttf` | JetBrains Mono | 500    |

Both families are licensed under the SIL Open Font License 1.1 and were
downloaded from Google Fonts.
