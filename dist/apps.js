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
export const KNOWN_FONTS = ["system", "Geist", "Inter", "Nunito", "Fredoka"];
/** Types an app's manifest object; returns it unchanged. */
export function defineAppManifest(manifest) {
    return manifest;
}
const COLOR_KEYS = [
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
export const CONTRAST_PAIRS = [
    ["bgInk", "bg"],
    ["ink", "surface"],
    ["muted", "surface"],
    ["accentInk", "accent"],
    ["link", "surface"],
];
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const LENGTH = /^(?:0|\d{1,3}(?:\.\d{1,3})?(?:px|rem|em))$/;
const SHADOW_COLOR = "(?:#[0-9a-fA-F]{3,8}|rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*(?:,\\s*(?:0|1|0?\\.\\d{1,3})\\s*)?\\))";
const SHADOW_LENGTH = "-?(?:0|\\d{1,3}(?:\\.\\d{1,3})?(?:px|rem|em))";
const ONE_SHADOW = `(?:inset\\s+)?${SHADOW_LENGTH}(?:\\s+${SHADOW_LENGTH}){1,3}\\s+${SHADOW_COLOR}`;
const SHADOW = new RegExp(`^(?:none|${ONE_SHADOW}(?:\\s*,\\s*${ONE_SHADOW})?)$`);
const ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function hasControlChars(value) {
    for (let i = 0; i < value.length; i += 1) {
        const code = value.charCodeAt(i);
        if (code < 0x20 || code === 0x7f)
            return true;
    }
    return false;
}
function text(value, field, max, errors) {
    if (typeof value !== "string" || value.trim().length === 0) {
        errors.push(`${field} must be a non-empty string`);
        return "";
    }
    const trimmed = value.trim();
    if (trimmed.length > max)
        errors.push(`${field} is longer than ${max} characters`);
    if (hasControlChars(trimmed))
        errors.push(`${field} has control characters`);
    return trimmed;
}
// WCAG 2 relative luminance of a #rgb / #rrggbb colour.
function luminance(hex) {
    let h = hex.slice(1);
    if (h.length === 3)
        h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const channel = (i) => {
        const c = parseInt(h.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}
/** WCAG 2 contrast ratio of two `#rgb` / `#rrggbb` colours (1 to 21). */
export function contrastRatio(a, b) {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Problems with one colour scheme: bad values, then text pairs under 4.5:1. Empty when fine. */
export function checkColors(value, scheme) {
    if (!isRecord(value))
        return [`theme.${scheme} must be an object`];
    const problems = [];
    for (const key of COLOR_KEYS) {
        const color = value[key];
        if (typeof color !== "string" || !HEX_COLOR.test(color)) {
            problems.push(`theme.${scheme}.${key} must be a #rgb or #rrggbb colour`);
        }
    }
    if (problems.length)
        return problems;
    const colors = value;
    for (const [fg, bg] of CONTRAST_PAIRS) {
        const ratio = contrastRatio(colors[fg], colors[bg]);
        if (ratio < 4.5)
            problems.push(`theme.${scheme}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, under 4.5:1`);
    }
    return problems;
}
function pickColors(value) {
    const out = {};
    for (const key of COLOR_KEYS)
        out[key] = value[key];
    return out;
}
function parseTheme(value, warnings) {
    if (value === undefined)
        return null;
    if (!isRecord(value)) {
        warnings.push("theme must be an object; ignored");
        return null;
    }
    const lightProblems = checkColors(value.light, "light");
    if (lightProblems.length) {
        warnings.push(...lightProblems, "theme ignored: its light colours failed the checks");
        return null;
    }
    let dark;
    if (value.dark !== undefined) {
        const darkProblems = checkColors(value.dark, "dark");
        if (darkProblems.length)
            warnings.push(...darkProblems, "theme.dark ignored: pages stay light");
        else
            dark = pickColors(value.dark);
    }
    const shape = (key, fallback) => {
        const v = value[key];
        if (typeof v === "string" && LENGTH.test(v.trim()))
            return v.trim();
        warnings.push(`theme.${key} must be a length like "8px"; using ${fallback}`);
        return fallback;
    };
    const shadow = typeof value.shadow === "string" && SHADOW.test(value.shadow.trim()) ? value.shadow.trim() : null;
    if (shadow === null)
        warnings.push('theme.shadow must be "none" or a simple box-shadow; using none');
    const font = (key) => {
        const v = value[key];
        if (KNOWN_FONTS.indexOf(v) !== -1)
            return v;
        warnings.push(`theme.${key} must be one of ${KNOWN_FONTS.join(", ")}; using system`);
        return "system";
    };
    const theme = {
        light: pickColors(value.light),
        radius: shape("radius", "8px"),
        borderWidth: shape("borderWidth", "1px"),
        shadow: shadow ?? "none",
        bodyFont: font("bodyFont"),
        headingFont: font("headingFont"),
    };
    if (dark)
        theme.dark = dark;
    return theme;
}
function sameSiteUrl(value, field, origin, allowedOrigins, errors) {
    if (typeof value !== "string" || value.trim().length === 0 || value.length > 2048 || hasControlChars(value)) {
        errors.push(`${field} must be a path or URL`);
        return "";
    }
    let url;
    try {
        url = new URL(value.trim(), origin);
    }
    catch {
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
export function parseAppManifest(value, origin, options = {}) {
    const errors = [];
    const warnings = [];
    if (!isRecord(value))
        return { ok: false, errors: ["manifest must be a JSON object"] };
    if (value.version !== APP_MANIFEST_VERSION) {
        return { ok: false, errors: [`version must be ${APP_MANIFEST_VERSION}`] };
    }
    const allowed = options.allowedOrigins ?? [];
    const id = typeof value.id === "string" && ID.test(value.id) ? value.id : "";
    if (!id)
        errors.push("id must be 1-32 lower-case letters, digits or dashes");
    const name = text(value.name, "name", 40, errors);
    const tagline = text(value.tagline, "tagline", 120, errors);
    let kind = "game";
    if (value.kind === "tool" || value.kind === "game")
        kind = value.kind;
    else if (value.kind !== undefined)
        warnings.push('kind must be "game" or "tool"; using game');
    const url = sameSiteUrl(value.url ?? "/", "url", origin, allowed, errors);
    const icon = sameSiteUrl(value.icon, "icon", origin, allowed, errors);
    let listed = true;
    if (typeof value.listed === "boolean")
        listed = value.listed;
    else if (value.listed !== undefined)
        warnings.push("listed must be true or false; using true");
    const theme = parseTheme(value.theme, warnings);
    if (errors.length)
        return { ok: false, errors };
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
};
const GENERIC_FALLBACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
/**
 * Default CSS font stacks. Apps that load fonts with `next/font` pass their own resolver to
 * `themeVariables()` instead (e.g. `"Nunito"` → `"var(--font-nunito), sans-serif"`).
 */
export function fontStack(font) {
    return font === "system" ? GENERIC_FALLBACK : `"${font}", ${GENERIC_FALLBACK}`;
}
// Theme values can end up inside a <style> element: allow only plain CSS value characters.
const SAFE_CSS_VALUE = /^[#(),.%\-\w\s"]+$/;
/** True for a value that's safe in a CSS declaration (no `;`, braces, `<`, `\` or `'`). */
export function isSafeCssValue(value) {
    return value.length > 0 && value.length <= 200 && SAFE_CSS_VALUE.test(value);
}
/**
 * The shared CSS variables for one colour scheme, e.g. `{ "--wordspy-bg": "#46B8F5", … }`.
 * Use it as a React `style`, or turn it into CSS with `themeCss()`. Unsafe values are dropped.
 */
export function themeVariables(theme, scheme = "light", resolveFont = fontStack) {
    const colors = scheme === "dark" && theme.dark ? theme.dark : theme.light;
    const values = {
        ...colors,
        radius: theme.radius,
        borderWidth: theme.borderWidth,
        shadow: theme.shadow,
        bodyFont: resolveFont(theme.bodyFont),
        headingFont: resolveFont(theme.headingFont),
    };
    const out = {};
    for (const key of Object.keys(THEME_VARIABLES)) {
        const value = values[key];
        if (typeof value === "string" && isSafeCssValue(value))
            out[THEME_VARIABLES[key]] = value;
    }
    return out;
}
function declarations(vars) {
    return Object.keys(vars)
        .map((name) => `${name}:${vars[name]};`)
        .join("");
}
/**
 * A stylesheet that applies the theme to `selector` (default `:root`): light colours, and dark
 * ones under `prefers-color-scheme: dark` when the theme has them. A theme without dark colours
 * also sets `color-scheme: light`, so the page stays light like the app.
 */
export function themeCss(theme, options = {}) {
    const selector = options.selector ?? ":root";
    const light = themeVariables(theme, "light", options.resolveFont);
    if (!theme.dark)
        return `${selector}{color-scheme:light;${declarations(light)}}`;
    const dark = themeVariables(theme, "dark", options.resolveFont);
    return (`${selector}{color-scheme:light dark;${declarations(light)}}` +
        `@media (prefers-color-scheme: dark){${selector}{${declarations(dark)}}}`);
}
