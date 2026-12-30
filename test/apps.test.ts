import { describe, expect, it } from "vitest";
import {
  findApp,
  fontStack,
  getApp,
  isSafeCssValue,
  themeCss,
  themeVariables,
  THEME_VARIABLES,
  WORDSPY_APPS,
  type AppColors,
} from "../src/apps";

// WCAG 2 relative luminance and contrast ratio, for #rgb / #rrggbb colours.
function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const channels = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const TEXT_PAIRS: [keyof AppColors, keyof AppColors][] = [
  ["bgInk", "bg"],
  ["ink", "surface"],
  ["muted", "surface"],
  ["accentInk", "accent"],
  ["link", "surface"],
];

describe("WORDSPY_APPS", () => {
  it("has unique ids and origins, and https origins with no paths", () => {
    const ids = WORDSPY_APPS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const origins = WORDSPY_APPS.flatMap((a) => a.origins);
    expect(new Set(origins).size).toBe(origins.length);
    for (const origin of origins) {
      expect(new URL(origin).origin).toBe(origin);
      expect(origin.startsWith("https://")).toBe(true);
    }
  });

  it("puts each app's home page on its canonical origin", () => {
    for (const app of WORDSPY_APPS) expect(new URL(app.url).origin).toBe(app.origins[0]);
  });

  it("has self-contained icons: inline SVG, or a PNG at least 64×64", () => {
    for (const app of WORDSPY_APPS) {
      if (app.icon.startsWith("data:image/svg+xml,")) {
        const svg = decodeURIComponent(app.icon.slice("data:image/svg+xml,".length));
        expect(svg.startsWith("<svg ")).toBe(true);
        expect(svg).toContain('viewBox="0 0 64 64"');
        expect(svg).not.toMatch(/href|<script|on\w+=/i);
      } else {
        expect(app.icon.startsWith("data:image/png;base64,")).toBe(true);
        const png = Buffer.from(app.icon.slice("data:image/png;base64,".length), "base64");
        expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
        const width = png.readUInt32BE(16);
        const height = png.readUInt32BE(20);
        expect(width).toBe(height);
        expect(width).toBeGreaterThanOrEqual(64);
        expect(png.length).toBeLessThan(16 * 1024);
      }
    }
  });

  for (const app of WORDSPY_APPS) {
    for (const scheme of ["light", "dark"] as const) {
      const colors = app.theme[scheme];
      if (!colors) continue;
      it(`${app.id} ${scheme}: text colours reach WCAG AA (4.5:1)`, () => {
        for (const [text, background] of TEXT_PAIRS) {
          const ratio = contrast(colors[text], colors[background]);
          expect(ratio, `${text} on ${background}: ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }

  it("only uses CSS-safe theme values", () => {
    for (const app of WORDSPY_APPS) {
      const vars = { ...themeVariables(app.theme, "light"), ...themeVariables(app.theme, "dark") };
      expect(Object.keys(vars).sort()).toEqual(Object.values(THEME_VARIABLES).sort());
    }
  });
});

describe("findApp", () => {
  it("matches every origin, with or without a path", () => {
    expect(findApp("https://grabble.wordspy.ca/play?x=1")?.id).toBe("grabble");
    expect(findApp("https://www.wordspy.ca/")?.id).toBe("wordspy");
    expect(findApp("https://wordspy.ca")?.id).toBe("wordspy");
    expect(findApp("https://4play.wordspy.ca/today")?.id).toBe("4play");
    expect(findApp("https://score.wordspy.ca/")?.id).toBe("scorekeeper");
  });

  it("rejects other sites, look-alikes, http, other ports and junk", () => {
    for (const value of [
      "https://grabble.wordspy.ca.evil.com/",
      "https://evil.com/?https://grabble.wordspy.ca",
      "http://grabble.wordspy.ca/",
      "https://grabble.wordspy.ca:8443/",
      "https://accounts.wordspy.ca/",
      "/account",
      "not a url",
      "",
      null,
      undefined,
    ]) {
      expect(findApp(value)).toBeNull();
    }
  });
});

describe("getApp", () => {
  it("returns the app or throws", () => {
    expect(getApp("grabble").name).toBe("Grabble");
    expect(() => getApp("nope" as never)).toThrow();
  });
});

describe("themeVariables / themeCss", () => {
  const grabble = getApp("grabble").theme;
  const scorekeeper = getApp("scorekeeper").theme;

  it("maps the theme to the shared variables", () => {
    const vars = themeVariables(grabble);
    expect(vars["--wordspy-bg"]).toBe("#46B8F5");
    expect(vars["--wordspy-shadow"]).toBe("0 5px 0 #1D1D3B");
    expect(vars["--wordspy-font-heading"]).toBe(fontStack("Fredoka"));
  });

  it("falls back to light colours for dark mode when the app has none", () => {
    expect(themeVariables(grabble, "dark")).toEqual(themeVariables(grabble, "light"));
  });

  it("uses a custom font resolver", () => {
    const vars = themeVariables(grabble, "light", (font) => `var(--font-${font.toLowerCase()}), sans-serif`);
    expect(vars["--wordspy-font-body"]).toBe("var(--font-nunito), sans-serif");
  });

  it("keeps light-only apps light", () => {
    const css = themeCss(grabble);
    expect(css).toMatch(/^:root\{color-scheme:light;--wordspy-bg:#46B8F5;/);
    expect(css).not.toContain("@media");
  });

  it("adds a dark block when the app has dark colours", () => {
    const css = themeCss(scorekeeper, { selector: "body" });
    expect(css).toContain("body{color-scheme:light dark;--wordspy-bg:#f6f4ef;");
    expect(css).toContain("@media (prefers-color-scheme: dark){body{--wordspy-bg:#141716;");
  });

  it("drops values that could break out of a declaration or a <style> element", () => {
    for (const bad of ["red;}body{display:none", "</style><script>", "url(x)\\", "a{b}", "'x'", ""]) {
      expect(isSafeCssValue(bad)).toBe(false);
    }
    const vars = themeVariables({ ...grabble, shadow: "0 0 0 red;}*{display:none" });
    expect(vars["--wordspy-shadow"]).toBeUndefined();
    expect(vars["--wordspy-bg"]).toBe("#46B8F5");
  });
});
