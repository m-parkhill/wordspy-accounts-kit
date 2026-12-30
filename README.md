# @wordspy/accounts

Client and server helpers for the shared WordSpy account service (`accounts.wordspy.ca`, repo
`wordspy-accounts`). Accounts are optional: games must work signed out. This kit only shows who's
signed in, links to sign-in/out, and lets your server check identity.

- `@wordspy/accounts`: framework-agnostic `getAccount()` with an offline cache, sign-in/out
  links, `getAccountToken()`.
- `@wordspy/accounts/react`: `useAccount()` and `<AccountButton/>` (inline styles, no CSS
  framework).
- `@wordspy/accounts/server`: `verifyAccountToken()` with `jose` and the service's JWKS.
- `@wordspy/accounts/apps`: the app manifest format (each app's name, icon and theme, served by
  the app itself) with its checks, and the shared CSS variables. No React, no DOM.

Works on Safari 15 / iOS 15 (same `browserslist` and lint rules as the games).

## Install

It's installed straight from GitHub; there's no npm publish step. Pin an exact release tag with
its tarball URL:

```jsonc
// package.json
"dependencies": {
  "@wordspy/accounts": "https://codeload.github.com/m-parkhill/wordspy-accounts-kit/tar.gz/refs/tags/v1.0.1"
}
```

or `npm install https://codeload.github.com/m-parkhill/wordspy-accounts-kit/tar.gz/refs/tags/v1.0.1`.
To upgrade, change the tag in the URL (see [CHANGELOG.md](CHANGELOG.md)) and run `npm install`.

**Why a tarball URL, not `github:…` or `git+https://…`?** npm rewrites git dependencies to
`git+ssh://git@github.com/…` in `package-lock.json`, and Vercel's build can't fetch over SSH. A
tarball URL is an ordinary https download: the lockfile keeps the codeload URL as `resolved` and
records an `integrity` hash, so `npm ci` is reproducible and fails if the download changes. This
was checked with npm 11: `npm install`, `npm ci` (also with an empty cache) and later installs of
other packages all leave `resolved` as the https URL with its `integrity`, and the `.`,
`./react`, `./server` and `./testing` subpaths and `dist/` resolve (Node and TypeScript
`moduleResolution: "Bundler"`). Pin a **version tag**, not a branch or `v1`: the integrity hash
would break as soon as the ref moved.

The built JavaScript and type declarations in `dist/` are committed, so installing needs no build
(and no `prepare` script). The tarball holds the whole repo (npm doesn't apply `files` to
remote tarballs), but only `dist/` is imported. React (18+) is an optional peer dependency, needed
only for `@wordspy/accounts/react`.

Older installs using `github:m-parkhill/wordspy-accounts-kit#v1` keep working (the `v1` tag still
follows the latest 1.x), but switch to the tarball URL if you deploy on Vercel.

## Configure

The default service is `https://accounts.wordspy.ca`. In development, point at your local
accounts app before anything else runs:

```ts
import { configureAccounts } from "@wordspy/accounts";

if (process.env.NODE_ENV === "development") {
  configureAccounts({ accountsOrigin: "http://localhost:3100" });
}
```

Your app's origin must be in the service's `TRUSTED_ORIGINS` (dev default: `http://localhost:3000`
to `:3010`). Add `https://accounts.wordspy.ca` (or your dev URL) to your CSP `connect-src`.

## Use it without React

```ts
import { accountPageUrl, getAccount, signInUrl, signOutUrl, subscribeAccount, getAccountSnapshot } from "@wordspy/accounts";

const account = await getAccount();
if (account.signedIn) {
  show(account.user.displayName, account.user.avatarBgColor, account.user.avatarTextColor);
  profileLink.href = accountPageUrl(); // "Back to <this site>" link there, and sign-out returns here
  if (account.offline) showOfflineBadge();
} else if (!account.offline) {
  link.href = signInUrl(); // returns to the current page afterwards
}

// Live updates (online again, page visible again, other tabs):
const unsubscribe = subscribeAccount(() => render(getAccountSnapshot().account));
```

`signInUrl(returnTo?)`, `signOutUrl(returnTo?)` and `accountPageUrl(returnTo?)` all default
`returnTo` to the current page in a browser (and leave it off on the server). The service only
honours `returnTo` URLs whose origin is in its `TRUSTED_ORIGINS` allowlist (others are ignored). On the
account page it shows a "Back to 4play.wordspy.ca"-style link, and signing out there returns to
`returnTo`.

`AccountState` is `{ signedIn: true, user, sessionExpiresAt, offline }` or
`{ signedIn: false, offline }`. `user` is `{ id, displayName, avatarBgColor, avatarTextColor, roles }`.

## React

```tsx
import { AccountButton, useAccount } from "@wordspy/accounts/react";

function Header() {
  return <AccountButton />; // "Sign in" link, or avatar + name (+ "offline" badge)
}

function Greeting() {
  const { account } = useAccount();
  return account?.signedIn ? <p>Hi {account.user.displayName}</p> : null;
}
```

`<AccountButton returnTo? className? style? signInLabel? offlineLabel? compact? />` renders
nothing until the state is known, and nothing when signed out and offline. Signed out it links to
sign-in; signed in it links to the account page. Both pass `returnTo` (default: the current page).

**Lazy loading.** Static games can keep the account code out of the main bundle and load it only
when needed (the package has `sideEffects: false`):

```tsx
import { lazy, Suspense } from "react";
const AccountButton = lazy(() => import("@wordspy/accounts/react").then((m) => ({ default: m.AccountButton })));

<Suspense fallback={null}><AccountButton /></Suspense>
```

## Offline mode

Built for games that work offline (Scorekeeper's service worker):

1. Every successful `/api/me` response is cached in `localStorage`
   (`wordspy-accounts:me:v1`); a signed-out response clears it.
2. When the service can't be reached (network error, 8-second timeout, 5xx, or
   `navigator.onLine === false`), the cached profile is returned with `offline: true`,
   **only until `sessionExpiresAt`**. After that it's treated as signed out, and an open page
   flips to signed out when the time passes.
3. The cached profile is **display-only**. Don't use it to authorise anything.
4. While anything is subscribed (`useAccount`, `<AccountButton/>`, `subscribeAccount`), the kit
   re-checks on the `online` event and when the page becomes visible, and follows other tabs.
5. Tokens are kept in memory only, never in storage.

## Tokens for your server

```ts
// browser
import { getAccountToken, AccountsUnavailableError } from "@wordspy/accounts";

const token = await getAccountToken(); // null when signed out; throws AccountsUnavailableError offline
await fetch("/api/scores", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
```

Tokens last 15 minutes and are reused until a minute before expiry.

```ts
// server (Node, Next.js route handlers, etc.)
import { getBearerToken, verifyAccountToken, InvalidAccountTokenError } from "@wordspy/accounts/server";

export async function POST(request: Request) {
  const token = getBearerToken(request);
  if (!token) return new Response("Unauthorized", { status: 401 });
  try {
    const player = await verifyAccountToken(token); // { id, displayName, roles, isAdmin, expiresAt }
    // ...
  } catch (err) {
    if (err instanceof InvalidAccountTokenError) return new Response("Unauthorized", { status: 401 });
    throw err;
  }
}
```

Defaults: issuer `https://accounts.wordspy.ca`, audience `wordspy`, JWKS
`https://accounts.wordspy.ca/.well-known/jwks.json`, ES256 only, 30 s clock tolerance. Pass
`{ accountsOrigin, issuer, audience, jwksUrl }` to override (e.g. `accountsOrigin:
"http://localhost:3100"` in dev). The JWKS is cached for 10 minutes. Use `isAdmin` in place of
email-based admin checks.

## App manifests and the shared theme

`@wordspy/accounts/apps` defines how a WordSpy app describes itself. **Each app serves a JSON
manifest at `/wordspy-app.json` on its own origin** (`APP_MANIFEST_PATH`): name, one-line
tagline, icon, and theme. The accounts service reads the manifests of the apps in its
`TRUSTED_ORIGINS`, to name and dress its sign-in and account pages in the game a player came
from, and serves the combined list at `GET /api/apps` for the games' menus. The data lives with
each app, so a change to a game's look ships with that game's deploy; the kit changes only when
the format does.

```ts
// src/wordspy-app.ts in your app: one source for the manifest (and, ideally, your own CSS)
import { defineAppManifest } from "@wordspy/accounts/apps";

export const wordspyApp = defineAppManifest({
  version: 1,
  id: "grabble",
  name: "Grabble",
  tagline: "Grab your letters. Beat the clock.",
  icon: "/wordspy-app-icon.svg", // a square PNG, SVG or WebP on your origin, ≥ 64×64, < 48 KB
  // kind: "tool", url: "/play", listed: false (hides it from other apps' menus)
  theme: {
    light: { bg: "#46B8F5", bgInk: "#1D1D3B", surface: "#ffffff", ink: "#1D1D3B", muted: "#3F3F5E",
      border: "#1D1D3B", accent: "#FFC93C", accentInk: "#1D1D3B", accentBorder: "#1D1D3B", link: "#1E5FC0" },
    // dark: { … } — leave it out if your app has no dark mode
    radius: "18px", borderWidth: "3px", shadow: "0 5px 0 #1D1D3B",
    bodyFont: "Nunito", headingFont: "Fredoka",
  },
});
```

```ts
// src/app/wordspy-app.json/route.ts
import { wordspyApp } from "@/wordspy-app";

export const dynamic = "force-static";
export function GET() {
  return Response.json(wordspyApp, { headers: { "Cache-Control": "public, max-age=300" } });
}
```

And a test, so a bad value fails your build rather than being ignored in production:

```ts
import { parseAppManifest } from "@wordspy/accounts/apps";
const result = parseAppManifest(wordspyApp, "https://grabble.wordspy.ca");
expect(result).toMatchObject({ ok: true, warnings: [] });
```

**What `parseAppManifest` checks** (the accounts service runs the same checks on what it fetches):

- `id` (lower-case letters, digits, dashes), `name` (≤ 40) and `tagline` (≤ 120) are required;
  `url` (default `/`) and `icon` must be on the app's own origin. Any of these wrong: the
  manifest is rejected.
- Colours must be `#rgb` or `#rrggbb`, and these pairs must reach WCAG AA, 4.5:1: `bgInk` on
  `bg`, `ink`, `muted` and `link` on `surface`, `accentInk` on `accent` (`contrastRatio()`). If
  the light colours fail, the theme is ignored (the app keeps its name and icon); if only `dark`
  fails, shared pages stay light.
- `radius` and `borderWidth` are simple lengths (`8px`, `0.5rem`); `shadow` is `none` or one or
  two plain box-shadows; fonts are one of `KNOWN_FONTS` (`system`, `Geist`, `Inter`, `Nunito`,
  `Fredoka`), the ones the accounts service hosts. Otherwise a default, with a warning.

### Shared CSS variables

Shared parts (the accounts pages, and later the kit's menus) read these CSS custom properties,
so they work with Tailwind, CSS Modules or plain CSS alike:

| Variable | Meaning |
| --- | --- |
| `--wordspy-bg`, `--wordspy-bg-ink` | Page background, and text drawn straight on it |
| `--wordspy-surface`, `--wordspy-ink`, `--wordspy-muted` | Cards, and body and secondary text on them |
| `--wordspy-border` | Borders and dividers |
| `--wordspy-accent`, `--wordspy-accent-ink` | Primary buttons, and their text |
| `--wordspy-accent-border` | Button outlines and the selected tab (usually the accent) |
| `--wordspy-link` | Links, secondary buttons and focus rings |
| `--wordspy-radius`, `--wordspy-border-width`, `--wordspy-shadow` | Shape of buttons and cards |
| `--wordspy-font-body`, `--wordspy-font-heading` | Font stacks |

Set them from a theme with `themeCss(theme)` (a stylesheet for `:root`, with a dark block if the
theme has dark colours) or `themeVariables(theme, scheme)` (an object for a React `style`). If
you load fonts with `next/font`, pass a resolver so the stack uses its variable:

```ts
const css = themeCss(wordspyApp.theme!, {
  resolveFont: (font) => (font === "Fredoka" ? "var(--font-fredoka), sans-serif" : "var(--font-nunito), sans-serif"),
});
```

A theme without `dark` colours means the app has no dark mode; `themeCss()` then sets
`color-scheme: light` so shared pages stay light too.

## Testing your app

`@wordspy/accounts/testing` resets the kit between tests (the account store is module state):

```ts
import { configureAccounts } from "@wordspy/accounts";
import { resetAccounts } from "@wordspy/accounts/testing";

beforeEach(() => {
  resetAccounts(); // state, config and the localStorage cache
  configureAccounts({ fetch: myFetchMock as typeof fetch });
});
```

Or reset parts: `resetAccountState()` (in-memory account, token, timers and listeners) and
`resetAccountsConfig()` (back to the defaults, undoing `configureAccounts()`). Mock `fetch` via
`configureAccounts({ fetch })`; `/api/me` returns `{ signedIn: false }` or
`{ signedIn: true, user, sessionExpiresAt }`.

## Development

```bash
nvm use            # Node 24
npm install
npm run lint       # includes Safari 15 API rules
npm run typecheck
npm test           # Vitest (jsdom for client code); also checks the committed dist/
npm run build      # rebuild dist/ and commit it with your source changes
npm run verify     # all of the above; fails if dist/ is out of date
```

### Releasing

1. Bump `version` in `package.json` (and `package-lock.json`), add a [CHANGELOG.md](CHANGELOG.md)
   entry, run `npm run verify`, and commit (including `dist/`). Merge to `main`.
2. On `main`, tag the release and move the major tag (for anyone still on `#v1`):
   ```bash
   git tag vX.Y.Z && git tag -f v1
   git push origin vX.Y.Z && git push -f origin v1
   ```
   Never move or re-create a `vX.Y.Z` tag: apps' lockfiles hold the tarball's integrity hash.
3. In each app, change the tag in the dependency URL
   (`…/tar.gz/refs/tags/vX.Y.Z`), run `npm install`, and commit `package.json` and
   `package-lock.json`.

### Safari 15

The source is compiled to ES2020 by `tsc`, which downlevels syntax but not APIs. Lint blocks the
common traps (`Array#at`, `findLast`, `toSorted`, `structuredClone`, `Object.groupBy`,
`Promise.withResolvers`, `AbortSignal.timeout`, regex lookbehind…). Timeouts use
`AbortController` + `setTimeout` since `AbortSignal.timeout` is Safari 16+. The server entry is
Node-only and exempt.

## License

MIT. See [LICENSE](LICENSE).
