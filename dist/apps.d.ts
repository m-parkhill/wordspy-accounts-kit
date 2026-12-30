/** Where every app serves its manifest, on its own origin. */
export declare const APP_MANIFEST_PATH = "/wordspy-app.json";
/** The manifest format version this kit reads and writes. */
export declare const APP_MANIFEST_VERSION = 1;
/**
 * Fonts the accounts service hosts itself (it can't load fonts from other sites). A theme may
 * name any of these; anything else falls back to the system font.
 */
export declare const KNOWN_FONTS: readonly ["system", "Geist", "Inter", "Nunito", "Fredoka"];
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
export declare function defineAppManifest(manifest: AppManifestInput): AppManifestInput;
export type ParsedAppManifest = {
    ok: true;
    manifest: AppManifest;
    warnings: string[];
} | {
    ok: false;
    errors: string[];
};
/** Text/background pairs that must reach 4.5:1. */
export declare const CONTRAST_PAIRS: [keyof AppColors, keyof AppColors][];
/** WCAG 2 contrast ratio of two `#rgb` / `#rrggbb` colours (1 to 21). */
export declare function contrastRatio(a: string, b: string): number;
/** Problems with one colour scheme: bad values, then text pairs under 4.5:1. Empty when fine. */
export declare function checkColors(value: unknown, scheme: string): string[];
/**
 * Checks a manifest fetched from `origin` and fills in defaults. Problems that make it unusable
 * (missing name, icon on another site…) are errors; a bad theme is only a warning and the
 * manifest comes back with `theme: null` (or without `dark`), so the app still gets a name and
 * icon. `allowedOrigins` lets `url` and `icon` point at the app's other origins (e.g. www).
 */
export declare function parseAppManifest(value: unknown, origin: string, options?: {
    allowedOrigins?: readonly string[];
}): ParsedAppManifest;
/**
 * The shared CSS custom properties. Shared parts (the accounts pages, the kit's menus) read
 * these; an app sets them from its theme with `themeCss()` or `themeVariables()`, whatever its
 * CSS framework.
 */
export declare const THEME_VARIABLES: {
    readonly bg: "--wordspy-bg";
    readonly bgInk: "--wordspy-bg-ink";
    readonly surface: "--wordspy-surface";
    readonly ink: "--wordspy-ink";
    readonly muted: "--wordspy-muted";
    readonly border: "--wordspy-border";
    readonly accent: "--wordspy-accent";
    readonly accentInk: "--wordspy-accent-ink";
    readonly accentBorder: "--wordspy-accent-border";
    readonly link: "--wordspy-link";
    readonly radius: "--wordspy-radius";
    readonly borderWidth: "--wordspy-border-width";
    readonly shadow: "--wordspy-shadow";
    readonly bodyFont: "--wordspy-font-body";
    readonly headingFont: "--wordspy-font-heading";
};
/**
 * Default CSS font stacks. Apps that load fonts with `next/font` pass their own resolver to
 * `themeVariables()` instead (e.g. `"Nunito"` → `"var(--font-nunito), sans-serif"`).
 */
export declare function fontStack(font: AppFontName): string;
/** True for a value that's safe in a CSS declaration (no `;`, braces, `<`, `\` or `'`). */
export declare function isSafeCssValue(value: string): boolean;
/**
 * The shared CSS variables for one colour scheme, e.g. `{ "--wordspy-bg": "#46B8F5", … }`.
 * Use it as a React `style`, or turn it into CSS with `themeCss()`. Unsafe values are dropped.
 */
export declare function themeVariables(theme: AppTheme, scheme?: "light" | "dark", resolveFont?: (font: AppFontName) => string): Record<string, string>;
/**
 * A stylesheet that applies the theme to `selector` (default `:root`): light colours, and dark
 * ones under `prefers-color-scheme: dark` when the theme has them. A theme without dark colours
 * also sets `color-scheme: light`, so the page stays light like the app.
 */
export declare function themeCss(theme: AppTheme, options?: {
    selector?: string;
    resolveFont?: (font: AppFontName) => string;
}): string;
