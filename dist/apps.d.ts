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
/** All WordSpy apps, in the order menus should list them. */
export declare const WORDSPY_APPS: readonly WordSpyApp[];
/** The app with this id. */
export declare function getApp(id: WordSpyAppId): WordSpyApp;
/**
 * The app a URL (or bare origin) belongs to, matched on its exact origin, or null.
 * Bad URLs, other sites and look-alike hosts return null.
 */
export declare function findApp(urlOrOrigin: string | null | undefined): WordSpyApp | null;
/**
 * The shared CSS custom properties. Kit components and the accounts pages read these; each app
 * sets them from its theme (with `themeVariables()`), whatever its CSS framework.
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
/** True for a value that's safe to put in a CSS declaration (no `;`, braces, `<`, quotes but `"`, or `\`). */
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
