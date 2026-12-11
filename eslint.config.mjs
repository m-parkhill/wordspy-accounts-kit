import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

// This package supports Safari 15.0 (browserslist in package.json), like every WordSpy app.
// TypeScript downlevels syntax but not runtime APIs or regex features. These are the newer ones
// Safari 15.0 lacks. Method names are matched without type information, so a safe call with the
// same name (Array#at) needs a different spelling. Copied from 4-Play's eslint.config.mjs.
const SAFARI_15_MISSING_METHODS = [
  "at",
  "findLast",
  "findLastIndex",
  "toSorted",
  "toReversed",
  "toSpliced",
  "with",
  "isWellFormed",
  "toWellFormed",
];
const SAFARI_15_MISSING_STATICS = [
  ["Object", "groupBy"],
  ["Map", "groupBy"],
  ["Promise", "withResolvers"],
  ["Array", "fromAsync"],
  // Not in 4-Play's list, but a likely trap in fetch code: Safari 16+.
  ["AbortSignal", "timeout"],
  ["AbortSignal", "any"],
];
const SAFARI_15_MESSAGE = "is missing from Safari 15.0, which WordSpy apps support; see README.md.";

const safari15Rules = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["src/server.ts"],
  rules: {
    "no-restricted-syntax": [
      "error",
      ...SAFARI_15_MISSING_METHODS.map((name) => ({
        selector: `CallExpression > MemberExpression.callee[property.name="${name}"]`,
        message: `.${name}() ${SAFARI_15_MESSAGE}`,
      })),
      ...SAFARI_15_MISSING_STATICS.map(([owner, name]) => ({
        selector: `MemberExpression[object.name="${owner}"][property.name="${name}"]`,
        message: `${owner}.${name} ${SAFARI_15_MESSAGE}`,
      })),
      {
        selector: 'CallExpression[callee.name="structuredClone"]',
        message: `structuredClone ${SAFARI_15_MESSAGE}`,
      },
      {
        selector: 'Property[key.name="behavior"][value.value="instant"]',
        message: `Scroll behavior "instant" ${SAFARI_15_MESSAGE} Set scrollLeft/scrollTop instead.`,
      },
      {
        selector: "Literal[regex.pattern=/\\(\\?<[=!]/]",
        message: `Regex lookbehind ${SAFARI_15_MESSAGE}`,
      },
    ],
  },
};

export default defineConfig([
  ...tseslint.configs.recommended,
  {
    files: ["src/**/*.tsx", "test/**/*.tsx"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  safari15Rules,
  globalIgnores(["dist/**", "node_modules/**", "coverage/**"]),
]);
