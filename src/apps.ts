// The WordSpy family of apps: one list shared by the accounts service (sign-in page context
// and skins) and the games (the "More games" menu). Add a new game here, then release the kit.
//
// Pure data and string helpers: no React, no DOM, no env. Safe on servers and in browsers.

import { WORDSPY_ICON_PNG } from "./icons/wordspy.js";

/** Fonts the shared theme can name. Each app loads its own; see `fontStack`. */
export type AppFontName = "Geist" | "Inter" | "Nunito" | "Fredoka" | "system";

/** One colour scheme. Every text/background pair here must reach WCAG AA (4.5:1); tests check it. */
export interface AppColors {
  /** Page background. */
  bg: string;
  /** Text drawn straight on `bg` (headings, back links). */
  bgInk: string;
  /** Cards and panels. */
  surface: string;
  /** Body text on `surface`. */
  ink: string;
  /** Secondary text on `surface`. */
  muted: string;
  /** Borders and dividers. */
  border: string;
  /** Primary button fill. */
  accent: string;
  /** Text on `accent`. */
  accentInk: string;
  /** Outline of primary and secondary buttons, and the selected-tab marker (usually `accent`). */
  accentBorder: string;
  /** Links, secondary buttons and focus rings on `surface`. */
  link: string;
}

export interface AppTheme {
  light: AppColors;
  /** Colours for dark mode. Omit when the app has no dark mode: its pages then stay light. */
  dark?: AppColors;
  /** Corner radius of buttons and cards, as CSS. */
  radius: string;
  /** Border width of buttons and cards, as CSS. */
  borderWidth: string;
  /** Shadow under buttons and cards, as CSS (`none` for flat apps). */
  shadow: string;
  bodyFont: AppFontName;
  headingFont: AppFontName;
}

export type WordSpyAppId = "wordspy" | "4play" | "grabble" | "scorekeeper";

export interface WordSpyApp {
  id: WordSpyAppId;
  name: string;
  /** One short line for menus and lists. */
  tagline: string;
  kind: "game" | "tool";
  /** Home page. */
  url: string;
  /** Every origin the app is served from (production). The first is the canonical one. */
  origins: readonly string[];
  /**
   * Square icon as a `data:` URL (SVG, or a PNG at least 64×64), for an <img> `src`. Needs
   * `img-src data:` in a CSP. Show it with `border-radius: 22%`: the SVG icons draw that corner
   * themselves, and WordSpy's square PNG needs it to match them.
   */
  icon: string;
  theme: AppTheme;
}

const FOUR_PLAY_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect width="64" height="64" rx="14" fill="#4f46e5"/>' +
  '<rect x="11" y="11" width="19" height="19" rx="4" fill="#ffffff"/>' +
  '<rect x="34" y="11" width="19" height="19" rx="4" fill="#c7d2fe"/>' +
  '<rect x="11" y="34" width="19" height="19" rx="4" fill="#c7d2fe"/>' +
  '<rect x="34" y="34" width="19" height="19" rx="4" fill="#c7d2fe"/>' +
  '<text x="20.5" y="26.5" font-family="system-ui,-apple-system,sans-serif" font-size="15" font-weight="800" ' +
  'fill="#4f46e5" text-anchor="middle">4</text></svg>';

const GRABBLE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect width="64" height="64" rx="14" fill="#46B8F5"/>' +
  '<rect x="14" y="16" width="36" height="36" rx="9" fill="#1D1D3B"/>' +
  '<rect x="14" y="11" width="36" height="36" rx="9" fill="#FFC93C" stroke="#1D1D3B" stroke-width="3"/>' +
  '<text x="32" y="38" font-family="system-ui,-apple-system,sans-serif" font-size="23" font-weight="800" ' +
  'fill="#1D1D3B" text-anchor="middle">G</text></svg>';

function svgIcon(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// Scorekeeper's own icon (public/icon.svg in its repo).
const SCOREKEEPER_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect width="64" height="64" rx="14" fill="#1f6f5c"/>' +
  '<rect x="14" y="12" width="26" height="36" rx="4" fill="#f6f4ef" transform="rotate(-10 27 30)"/>' +
  '<rect x="24" y="16" width="26" height="36" rx="4" fill="#fff" stroke="#1f6f5c" stroke-width="2"/>' +
  '<text x="37" y="41" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#1f6f5c" ' +
  'text-anchor="middle">75</text></svg>';

/** All WordSpy apps, in the order menus should list them. */
export const WORDSPY_APPS: readonly WordSpyApp[] = [
  {
    id: "wordspy",
    name: "WordSpy",
    tagline: "Guess your opponent's secret word before they guess yours.",
    kind: "game",
    url: "https://wordspy.ca/",
    origins: ["https://wordspy.ca", "https://www.wordspy.ca"],
    icon: WORDSPY_ICON_PNG,
    theme: {
      light: {
        bg: "#fffdf7",
        bgInk: "#172554",
        surface: "#ffffff",
        ink: "#111111",
        muted: "#334155",
        border: "#e0e0e0",
        accent: "#b45309",
        accentInk: "#ffffff",
        accentBorder: "#b45309",
        link: "#9a3412",
      },
      dark: {
        bg: "#0b1220",
        bgInk: "#f8fafc",
        surface: "#111a2e",
        ink: "#eef2ff",
        muted: "#cbd5e1",
        border: "#2b3648",
        accent: "#d97706",
        accentInk: "#0b1220",
        accentBorder: "#d97706",
        link: "#fbbf24",
      },
      radius: "12px",
      borderWidth: "1px",
      shadow: "0 12px 28px rgba(15, 23, 42, 0.1)",
      bodyFont: "Geist",
      headingFont: "Geist",
    },
  },
  {
    id: "4play",
    name: "4-Play",
    tagline: "A daily puzzle: build words from letter tiles.",
    kind: "game",
    url: "https://4play.wordspy.ca/",
    origins: ["https://4play.wordspy.ca"],
    icon: svgIcon(FOUR_PLAY_ICON),
    theme: {
      // 4-Play has no dark mode yet.
      light: {
        bg: "#f8fafc",
        bgInk: "#0f172a",
        surface: "#ffffff",
        ink: "#0f172a",
        muted: "#475569",
        border: "#cbd5e1",
        accent: "#4f46e5",
        accentInk: "#ffffff",
        accentBorder: "#4f46e5",
        link: "#4338ca",
      },
      radius: "8px",
      borderWidth: "1px",
      shadow: "none",
      // 4-Play's CSS asks for Inter but doesn't load it, so players see the system font.
      bodyFont: "system",
      headingFont: "system",
    },
  },
  {
    id: "grabble",
    name: "Grabble",
    tagline: "Grab your letters. Beat the clock.",
    kind: "game",
    url: "https://grabble.wordspy.ca/",
    origins: ["https://grabble.wordspy.ca"],
    icon: svgIcon(GRABBLE_ICON),
    theme: {
      // Grabble has no dark mode.
      light: {
        bg: "#46B8F5",
        bgInk: "#1D1D3B",
        surface: "#ffffff",
        ink: "#1D1D3B",
        muted: "#3F3F5E",
        border: "#1D1D3B",
        accent: "#FFC93C",
        accentInk: "#1D1D3B",
        accentBorder: "#1D1D3B",
        link: "#1E5FC0",
      },
      radius: "18px",
      borderWidth: "3px",
      shadow: "0 5px 0 #1D1D3B",
      bodyFont: "Nunito",
      headingFont: "Fredoka",
    },
  },
  {
    id: "scorekeeper",
    name: "Scorekeeper",
    tagline: "Keep score for your card games.",
    kind: "tool",
    url: "https://score.wordspy.ca/",
    origins: ["https://score.wordspy.ca"],
    icon: svgIcon(SCOREKEEPER_ICON),
    theme: {
      light: {
        bg: "#f6f4ef",
        bgInk: "#1d1f1e",
        surface: "#ffffff",
        ink: "#1d1f1e",
        muted: "#5f6360",
        border: "#dedad0",
        accent: "#1f6f5c",
        accentInk: "#ffffff",
        accentBorder: "#1f6f5c",
        link: "#1f6f5c",
      },
      dark: {
        bg: "#141716",
        bgInk: "#ecefed",
        surface: "#1e2221",
        ink: "#ecefed",
        muted: "#9aa29e",
        border: "#333a37",
        accent: "#3fb28f",
        accentInk: "#0b1512",
        accentBorder: "#3fb28f",
        link: "#5fd1ad",
      },
      radius: "12px",
      borderWidth: "1px",
      shadow: "none",
      bodyFont: "system",
      headingFont: "system",
    },
  },
];

/** The app with this id. */
export function getApp(id: WordSpyAppId): WordSpyApp {
  const app = WORDSPY_APPS.filter((a) => a.id === id)[0];
  if (!app) throw new Error(`Unknown WordSpy app: ${id}`);
  return app;
}

/**
 * The app a URL (or bare origin) belongs to, matched on its exact origin, or null.
 * Bad URLs, other sites and look-alike hosts return null.
 */
export function findApp(urlOrOrigin: string | null | undefined): WordSpyApp | null {
  if (!urlOrOrigin) return null;
  let origin: string;
  try {
    origin = new URL(urlOrOrigin).origin;
  } catch {
    return null;
  }
  for (const app of WORDSPY_APPS) {
    if (app.origins.indexOf(origin) !== -1) return app;
  }
  return null;
}

/**
 * The shared CSS custom properties. Kit components and the accounts pages read these; each app
 * sets them from its theme (with `themeVariables()`), whatever its CSS framework.
 */
export const THEME_VARIABLES = {
  bg: "--wordspy-bg",
  bgInk: "--wordspy-bg-ink",
  surface: "--wordspy-surface",
  ink: "--wordspy-ink",
  muted: "--wordspy-muted",
  border: "--wordspy-border",
  accent: "--wordspy-accent",
  accentInk: "--wordspy-accent-ink",
  accentBorder: "--wordspy-accent-border",
  link: "--wordspy-link",
  radius: "--wordspy-radius",
  borderWidth: "--wordspy-border-width",
  shadow: "--wordspy-shadow",
  bodyFont: "--wordspy-font-body",
  headingFont: "--wordspy-font-heading",
} as const;

const GENERIC_FALLBACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/**
 * Default CSS font stacks. Apps that load fonts with `next/font` pass their own resolver to
 * `themeVariables()` instead (e.g. `"Nunito"` → `"var(--font-nunito), sans-serif"`).
 */
export function fontStack(font: AppFontName): string {
  return font === "system" ? GENERIC_FALLBACK : `"${font}", ${GENERIC_FALLBACK}`;
}

// Theme values end up inside a <style> element: allow only plain CSS value characters.
const SAFE_CSS_VALUE = /^[#(),.%\-\w\s"]+$/;

/** True for a value that's safe to put in a CSS declaration (no `;`, braces, `<`, quotes but `"`, or `\`). */
export function isSafeCssValue(value: string): boolean {
  return value.length > 0 && value.length <= 200 && SAFE_CSS_VALUE.test(value);
}

/**
 * The shared CSS variables for one colour scheme, e.g. `{ "--wordspy-bg": "#46B8F5", … }`.
 * Use it as a React `style`, or turn it into CSS with `themeCss()`. Unsafe values are dropped.
 */
export function themeVariables(
  theme: AppTheme,
  scheme: "light" | "dark" = "light",
  resolveFont: (font: AppFontName) => string = fontStack,
): Record<string, string> {
  const colors = scheme === "dark" && theme.dark ? theme.dark : theme.light;
  const values: Record<keyof typeof THEME_VARIABLES, string> = {
    ...colors,
    radius: theme.radius,
    borderWidth: theme.borderWidth,
    shadow: theme.shadow,
    bodyFont: resolveFont(theme.bodyFont),
    headingFont: resolveFont(theme.headingFont),
  };
  const out: Record<string, string> = {};
  for (const key of Object.keys(THEME_VARIABLES) as (keyof typeof THEME_VARIABLES)[]) {
    const value = values[key];
    if (isSafeCssValue(value)) out[THEME_VARIABLES[key]] = value;
  }
  return out;
}

function declarations(vars: Record<string, string>): string {
  return Object.keys(vars)
    .map((name) => `${name}:${vars[name]};`)
    .join("");
}

/**
 * A stylesheet that applies the theme to `selector` (default `:root`): light colours, and dark
 * ones under `prefers-color-scheme: dark` when the theme has them. A theme without dark colours
 * also sets `color-scheme: light`, so the page stays light like the app.
 */
export function themeCss(
  theme: AppTheme,
  options: { selector?: string; resolveFont?: (font: AppFontName) => string } = {},
): string {
  const selector = options.selector ?? ":root";
  const light = themeVariables(theme, "light", options.resolveFont);
  if (!theme.dark) return `${selector}{color-scheme:light;${declarations(light)}}`;
  const dark = themeVariables(theme, "dark", options.resolveFont);
  return (
    `${selector}{color-scheme:light dark;${declarations(light)}}` +
    `@media (prefers-color-scheme: dark){${selector}{${declarations(dark)}}}`
  );
}
