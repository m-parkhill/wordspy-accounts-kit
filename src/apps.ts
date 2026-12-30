// The WordSpy app manifest: the contract between the games and the accounts service.
//
// Each app describes itself (name, icon, theme) in a JSON file on its own origin, at
// APP_MANIFEST_PATH. The accounts service reads those files for the apps it trusts, to name and
// dress its pages in the game a player came from, and to serve the list of apps to the games'
// menus. The kit only defines the format and checks it: the data lives with each app, so a
// change to a game's look ships with that game's own deploy.
//
// Pure data and string helpers: no React, no DOM, no env. Safe on servers and in browsers.

/** Where every app serves its manifest, on its own origin. */
export const APP_MANIFEST_PATH = "/wordspy-app.json";

/** The manifest format version this kit reads and writes. */
export const APP_MANIFEST_VERSION = 1;

/**
 * Fonts the accounts service hosts itself (it can't load fonts from other sites). A theme may
 * name any of these; anything else falls back to the system font.
 */
export const KNOWN_FONTS = ["system", "Geist", "Inter", "Nunito", "Fredoka"] as const;
export type AppFontName = (typeof KNOWN_FONTS)[number];

/** One colour scheme, as `#rgb` or `#rrggbb`. Text/background pairs must reach WCAG AA (4.5:1). */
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
  /** Colours for dark mode. Omit when the app has no dark mode: shared pages then stay light. */
  dark?: AppColors;
  /** Corner radius of buttons, e.g. `"8px"` (cards add a little). */
  radius: string;
  /** Border width of buttons and cards, e.g. `"1px"`. */
  borderWidth: string;
  /** Shadow under buttons and cards, e.g. `"0 5px 0 #1D1D3B"`, or `"none"`. */
  shadow: string;
  bodyFont: AppFontName;
  headingFont: AppFontName;
}

/** What an app writes in its manifest file. */
export interface AppManifestInput {
  version: 1;
  /** Short stable id, e.g. `"grabble"` (lower-case letters, digits and dashes). */
  id: string;
  name: string;
  /** One short line for menus and lists. */
  tagline: string;
  /** Default `"game"`. */
  kind?: "game" | "tool";
  /** Home page: a path on this origin (default `"/"`) or a full URL. */
  url?: string;
  /**
   * Square icon (PNG, SVG or WebP, at least 64×64, under 48 KB): a path on this origin. Shown
   * with `border-radius: 22%`, so leave the corners plain or round them to match.
   */
  icon: string;
  /** Set false to take the app out of other apps' menus (its sign-in context still works). */
  listed?: boolean;
  /** Without a theme, shared pages keep their own look. */
  theme?: AppTheme;
}

/** A manifest after `parseAppManifest`: defaults filled in, URLs absolute. */
export interface AppManifest {
  version: 1;
  id: string;
  name: string;
  tagline: string;
  kind: "game" | "tool";
  url: string;
  icon: string;
  listed: boolean;
  /** null when the manifest had none, or its light colours failed the checks. */
  theme: AppTheme | null;
}

/** One entry of the accounts service's `GET /api/apps`. */
export interface ListedApp {
  id: string;
  name: string;
  tagline: string;
  kind: "game" | "tool";
  url: string;
  /** A `data:` URL. Show it only in an <img> (allow `img-src data:`), with `border-radius: 22%`. */
  icon: string;
}

export interface AppsResponse {
  version: 1;
  apps: ListedApp[];
}

/** Types an app's manifest object; returns it unchanged. */
export function defineAppManifest(manifest: AppManifestInput): AppManifestInput {
  return manifest;
}

// ---------------------------------------------------------------------------------------------
// Checking

export type ParsedAppManifest =
  | { ok: true; manifest: AppManifest; warnings: string[] }
  | { ok: false; errors: string[] };

const COLOR_KEYS: (keyof AppColors)[] = [
  "bg",
  "bgInk",
  "surface",
  "ink",
  "muted",
  "border",
  "accent",
  "accentInk",
  "accentBorder",
  "link",
];

/** Text/background pairs that must reach 4.5:1. */
export const CONTRAST_PAIRS: [keyof AppColors, keyof AppColors][] = [
  ["bgInk", "bg"],
  ["ink", "surface"],
  ["muted", "surface"],
  ["accentInk", "accent"],
  ["link", "surface"],
];

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const LENGTH = /^(?:0|\d{1,3}(?:\.\d{1,3})?(?:px|rem|em))$/;
const SHADOW_COLOR =
  "(?:#[0-9a-fA-F]{3,8}|rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*(?:,\\s*(?:0|1|0?\\.\\d{1,3})\\s*)?\\))";
const SHADOW_LENGTH = "-?(?:0|\\d{1,3}(?:\\.\\d{1,3})?(?:px|rem|em))";
const ONE_SHADOW = `(?:inset\\s+)?${SHADOW_LENGTH}(?:\\s+${SHADOW_LENGTH}){1,3}\\s+${SHADOW_COLOR}`;
const SHADOW = new RegExp(`^(?:none|${ONE_SHADOW}(?:\\s*,\\s*${ONE_SHADOW})?)$`);
const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

function text(value: unknown, field: string, max: number, errors: string[]): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    errors.push(`${field} must be a non-empty string`);
    return "";
  }
  const trimmed = value.trim();
  if (trimmed.length > max) errors.push(`${field} is longer than ${max} characters`);
  if (hasControlChars(trimmed)) errors.push(`${field} has control characters`);
  return trimmed;
}

// WCAG 2 relative luminance of a #rgb / #rrggbb colour.
function luminance(hex: string): number {
  let h = hex.slice(1);
  if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!;
  const channel = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** WCAG 2 contrast ratio of two `#rgb` / `#rrggbb` colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Problems with one colour scheme: bad values, then text pairs under 4.5:1. Empty when fine. */
export function checkColors(value: unknown, scheme: string): string[] {
  if (!isRecord(value)) return [`theme.${scheme} must be an object`];
  const problems: string[] = [];
  for (const key of COLOR_KEYS) {
    const color = value[key];
    if (typeof color !== "string" || !HEX_COLOR.test(color)) {
      problems.push(`theme.${scheme}.${key} must be a #rgb or #rrggbb colour`);
    }
  }
  if (problems.length) return problems;
  const colors = value as unknown as AppColors;
  for (const [fg, bg] of CONTRAST_PAIRS) {
    const ratio = contrastRatio(colors[fg], colors[bg]);
    if (ratio < 4.5) problems.push(`theme.${scheme}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, under 4.5:1`);
  }
  return problems;
}

function pickColors(value: Record<string, unknown>): AppColors {
  const out = {} as AppColors;
  for (const key of COLOR_KEYS) out[key] = value[key] as string;
  return out;
}

function parseTheme(value: unknown, warnings: string[]): AppTheme | null {
  if (value === undefined) return null;
  if (!isRecord(value)) {
    warnings.push("theme must be an object; ignored");
    return null;
  }
  const lightProblems = checkColors(value.light, "light");
  if (lightProblems.length) {
    warnings.push(...lightProblems, "theme ignored: its light colours failed the checks");
    return null;
  }
  let dark: AppColors | undefined;
  if (value.dark !== undefined) {
    const darkProblems = checkColors(value.dark, "dark");
    if (darkProblems.length) warnings.push(...darkProblems, "theme.dark ignored: pages stay light");
    else dark = pickColors(value.dark as Record<string, unknown>);
  }
  const shape = (key: "radius" | "borderWidth", fallback: string) => {
    const v = value[key];
    if (typeof v === "string" && LENGTH.test(v.trim())) return v.trim();
    warnings.push(`theme.${key} must be a length like "8px"; using ${fallback}`);
    return fallback;
  };
  const shadow = typeof value.shadow === "string" && SHADOW.test(value.shadow.trim()) ? value.shadow.trim() : null;
  if (shadow === null) warnings.push('theme.shadow must be "none" or a simple box-shadow; using none');
  const font = (key: "bodyFont" | "headingFont"): AppFontName => {
    const v = value[key];
    if ((KNOWN_FONTS as readonly unknown[]).indexOf(v) !== -1) return v as AppFontName;
    warnings.push(`theme.${key} must be one of ${KNOWN_FONTS.join(", ")}; using system`);
    return "system";
  };
  const theme: AppTheme = {
    light: pickColors(value.light as Record<string, unknown>),
    radius: shape("radius", "8px"),
    borderWidth: shape("borderWidth", "1px"),
    shadow: shadow ?? "none",
    bodyFont: font("bodyFont"),
    headingFont: font("headingFont"),
  };
  if (dark) theme.dark = dark;
  return theme;
}

function sameSiteUrl(
  value: unknown,
  field: string,
  origin: string,
  allowedOrigins: readonly string[],
  errors: string[],
): string {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > 2048 || hasControlChars(value)) {
    errors.push(`${field} must be a path or URL`);
    return "";
  }
  let url: URL;
  try {
    url = new URL(value.trim(), origin);
  } catch {
    errors.push(`${field} is not a valid URL`);
    return "";
  }
  if (url.origin !== origin && allowedOrigins.indexOf(url.origin) === -1) {
    errors.push(`${field} must be on ${origin}`);
    return "";
  }
  if (url.username || url.password) {
    errors.push(`${field} must not contain credentials`);
    return "";
  }
  return url.toString();
}

/**
 * Checks a manifest fetched from `origin` and fills in defaults. Problems that make it unusable
 * (missing name, icon on another site…) are errors; a bad theme is only a warning and the
 * manifest comes back with `theme: null` (or without `dark`), so the app still gets a name and
 * icon. `allowedOrigins` lets `url` and `icon` point at the app's other origins (e.g. www).
 */
export function parseAppManifest(
  value: unknown,
  origin: string,
  options: { allowedOrigins?: readonly string[] } = {},
): ParsedAppManifest {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ["manifest must be a JSON object"] };
  if (value.version !== APP_MANIFEST_VERSION) {
    return { ok: false, errors: [`version must be ${APP_MANIFEST_VERSION}`] };
  }
  const allowed = options.allowedOrigins ?? [];
  const id = typeof value.id === "string" && ID.test(value.id) ? value.id : "";
  if (!id) errors.push("id must be 1-32 lower-case letters, digits or dashes");
  const name = text(value.name, "name", 40, errors);
  const tagline = text(value.tagline, "tagline", 120, errors);
  let kind: "game" | "tool" = "game";
  if (value.kind === "tool" || value.kind === "game") kind = value.kind;
  else if (value.kind !== undefined) warnings.push('kind must be "game" or "tool"; using game');
  const url = sameSiteUrl(value.url ?? "/", "url", origin, allowed, errors);
  const icon = sameSiteUrl(value.icon, "icon", origin, allowed, errors);
  let listed = true;
  if (typeof value.listed === "boolean") listed = value.listed;
  else if (value.listed !== undefined) warnings.push("listed must be true or false; using true");
  const theme = parseTheme(value.theme, warnings);
  if (errors.length) return { ok: false, errors };
  return { ok: true, manifest: { version: 1, id, name, tagline, kind, url, icon, listed, theme }, warnings };
}

// ---------------------------------------------------------------------------------------------
// Shared CSS variables

/**
 * The shared CSS custom properties. Shared parts (the accounts pages, the kit's menus) read
 * these; an app sets them from its theme with `themeCss()` or `themeVariables()`, whatever its
 * CSS framework.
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

// Theme values can end up inside a <style> element: allow only plain CSS value characters.
const SAFE_CSS_VALUE = /^[#(),.%\-\w\s"]+$/;

/** True for a value that's safe in a CSS declaration (no `;`, braces, `<`, `\` or `'`). */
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
    if (typeof value === "string" && isSafeCssValue(value)) out[THEME_VARIABLES[key]] = value;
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
