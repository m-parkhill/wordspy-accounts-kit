import { describe, expect, it } from "vitest";
import {
  APP_MANIFEST_PATH,
  checkColors,
  contrastRatio,
  defineAppManifest,
  fontStack,
  isSafeCssValue,
  parseAppManifest,
  themeCss,
  themeVariables,
  THEME_VARIABLES,
  type AppColors,
  type AppManifestInput,
  type AppTheme,
} from "../src/apps";

const ORIGIN = "https://grabble.example";

const LIGHT: AppColors = {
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
};

const DARK: AppColors = {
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
};

const THEME: AppTheme = {
  light: LIGHT,
  radius: "18px",
  borderWidth: "3px",
  shadow: "0 5px 0 #1D1D3B",
  bodyFont: "Nunito",
  headingFont: "Fredoka",
};

const MANIFEST = defineAppManifest({
  version: 1,
  id: "grabble",
  name: "Grabble",
  tagline: "Grab your letters. Beat the clock.",
  icon: "/wordspy-app-icon.svg",
  theme: THEME,
});

function parse(overrides: Record<string, unknown>, options?: { allowedOrigins?: string[] }) {
  return parseAppManifest({ ...MANIFEST, ...overrides }, ORIGIN, options);
}

describe("parseAppManifest", () => {
  it("accepts a good manifest and fills in defaults", () => {
    const result = parseAppManifest(MANIFEST, ORIGIN);
    expect(result).toEqual({
      ok: true,
      warnings: [],
      manifest: {
        version: 1,
        id: "grabble",
        name: "Grabble",
        tagline: "Grab your letters. Beat the clock.",
        kind: "game",
        url: `${ORIGIN}/`,
        icon: `${ORIGIN}/wordspy-app-icon.svg`,
        listed: true,
        theme: THEME,
      },
    });
    expect(APP_MANIFEST_PATH).toBe("/wordspy-app.json");
  });

  it("keeps kind, listed, url and a dark scheme", () => {
    const result = parse({ kind: "tool", listed: false, url: "/play", theme: { ...THEME, dark: DARK } });
    expect(result.ok && result.manifest).toMatchObject({
      kind: "tool",
      listed: false,
      url: `${ORIGIN}/play`,
      theme: { dark: DARK },
    });
  });

  it("drops unknown fields", () => {
    const result = parse({ extra: "<script>", theme: { ...THEME, extra: 1, light: { ...LIGHT, extra: "x" } } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.manifest).not.toHaveProperty("extra");
    expect(result.manifest.theme).not.toHaveProperty("extra");
    expect(result.manifest.theme?.light).not.toHaveProperty("extra");
  });

  it.each([
    [null, "manifest must be a JSON object"],
    [[], "manifest must be a JSON object"],
    [{ ...MANIFEST, version: 2 }, "version must be 1"],
  ])("rejects %j", (value, error) => {
    expect(parseAppManifest(value, ORIGIN)).toEqual({ ok: false, errors: [error] });
  });

  it.each([
    [{ id: "Grabble" }, "id must be"],
    [{ id: "" }, "id must be"],
    [{ name: "" }, "name must be a non-empty string"],
    [{ name: "x".repeat(41) }, "name is longer than 40"],
    [{ tagline: "a\nb" }, "tagline has control characters"],
    [{ icon: "https://evil.example/icon.svg" }, "icon must be on https://grabble.example"],
    [{ icon: "//evil.example/icon.svg" }, "icon must be on https://grabble.example"],
    [{ icon: undefined }, "icon must be a path or URL"],
    [{ url: "https://evil.example/" }, "url must be on https://grabble.example"],
    [{ url: "https://user:pw@grabble.example/" }, "url must not contain credentials"],
    [{ url: "javascript:alert(1)" }, "url must be on https://grabble.example"],
  ])("rejects %j", (overrides, error) => {
    const result = parse(overrides);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.join("\n")).toContain(error);
  });

  it("lets url and icon use the app's other allowed origins", () => {
    const result = parse({ url: "https://www.grabble.example/" }, { allowedOrigins: ["https://www.grabble.example"] });
    expect(result.ok && result.manifest.url).toBe("https://www.grabble.example/");
  });

  it("ignores a theme whose light colours fail, but keeps the app", () => {
    const result = parse({ theme: { ...THEME, light: { ...LIGHT, muted: "#9a9a9a" } } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.manifest.theme).toBeNull();
    expect(result.warnings.join("\n")).toMatch(/muted on surface is 2\.\d\d:1/);
  });

  it("ignores only the dark scheme when it fails", () => {
    const result = parse({ theme: { ...THEME, dark: { ...DARK, link: "#333333" } } });
    expect(result.ok && result.manifest.theme).toEqual(THEME);
    expect(result.ok && result.warnings.join("\n")).toContain("theme.dark ignored");
  });

  it("falls back for bad shapes and fonts, with warnings", () => {
    const result = parse({
      theme: { ...THEME, radius: "18px;}", borderWidth: "calc(1px)", shadow: "0 0 0 red", headingFont: "Comic Sans" },
    });
    expect(result.ok && result.manifest.theme).toMatchObject({
      radius: "8px",
      borderWidth: "1px",
      shadow: "none",
      headingFont: "system",
    });
    expect(result.ok && result.warnings).toHaveLength(4);
  });

  it("accepts colours only as hex", () => {
    for (const bad of ["red", "rgb(0,0,0)", "#12345", "#1234567", "#ggg", "var(--x)"]) {
      expect(checkColors({ ...LIGHT, bg: bad }, "light")[0]).toContain("theme.light.bg must be");
    }
  });

  it("accepts simple shadows", () => {
    for (const shadow of ["none", "0 5px 0 #1D1D3B", "0 12px 28px rgba(15, 23, 42, 0.1)", "inset 0 -2px 0 #000, 0 1px 2px #0003"]) {
      const result = parse({ theme: { ...THEME, shadow } });
      expect(result.ok && result.manifest.theme?.shadow).toBe(shadow);
    }
  });
});

describe("contrastRatio", () => {
  it("matches WCAG's values", () => {
    expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#fff", "#fff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});

describe("themeVariables / themeCss", () => {
  it("maps every theme value to a shared variable", () => {
    const vars = themeVariables(THEME);
    expect(Object.keys(vars).sort()).toEqual(Object.values(THEME_VARIABLES).sort());
    expect(vars["--wordspy-bg"]).toBe("#46B8F5");
    expect(vars["--wordspy-shadow"]).toBe("0 5px 0 #1D1D3B");
    expect(vars["--wordspy-font-heading"]).toBe(fontStack("Fredoka"));
  });

  it("falls back to light colours for dark mode when the app has none", () => {
    expect(themeVariables(THEME, "dark")).toEqual(themeVariables(THEME, "light"));
  });

  it("uses a custom font resolver", () => {
    const vars = themeVariables(THEME, "light", (font) => `var(--font-${font.toLowerCase()}), sans-serif`);
    expect(vars["--wordspy-font-body"]).toBe("var(--font-nunito), sans-serif");
  });

  it("keeps light-only apps light", () => {
    const css = themeCss(THEME);
    expect(css).toMatch(/^:root\{color-scheme:light;--wordspy-bg:#46B8F5;/);
    expect(css).not.toContain("@media");
  });

  it("adds a dark block when the app has dark colours", () => {
    const css = themeCss({ ...THEME, dark: DARK }, { selector: "body" });
    expect(css).toContain("body{color-scheme:light dark;--wordspy-bg:#46B8F5;");
    expect(css).toContain("@media (prefers-color-scheme: dark){body{--wordspy-bg:#141716;");
  });

  it("drops values that could break out of a declaration or a <style> element", () => {
    for (const bad of ["red;}body{display:none", "</style><script>", "url(x)\\", "a{b}", "'x'", ""]) {
      expect(isSafeCssValue(bad)).toBe(false);
    }
    const vars = themeVariables({ ...THEME, shadow: "0 0 0 red;}*{display:none" });
    expect(vars["--wordspy-shadow"]).toBeUndefined();
    expect(vars["--wordspy-bg"]).toBe("#46B8F5");
  });
});

// Typing only: a manifest without optional fields is valid input.
const minimal: AppManifestInput = { version: 1, id: "x", name: "X", tagline: "X.", icon: "/x.png" };
void minimal;
