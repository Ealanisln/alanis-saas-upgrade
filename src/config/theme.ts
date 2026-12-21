/**
 * Browser-chrome color (`<meta name="theme-color">`) per theme. Single source
 * for the root layout's static tag and Nav's class-theme sync.
 *
 * Must equal `--bg` in `src/styles/index.css` (`:root` / `.dark`) — CSS cannot
 * import this, so `src/config/__tests__/theme.test.ts` pins the pair.
 */
export const THEME_COLOR = {
  light: "#F7F8FA",
  dark: "#0F1115",
} as const;
