# @wordspy/accounts

Client and server helpers for the shared WordSpy account service (`accounts.wordspy.ca`, repo
`wordspy-accounts`). Accounts are optional: games must work signed out. This kit only shows who's
signed in, links to sign-in/out, and lets your server check identity.

- `@wordspy/accounts`: framework-agnostic `getAccount()` with an offline cache, sign-in/out
  links, `getAccountToken()`.
- `@wordspy/accounts/react`: `useAccount()` and `<AccountButton/>` (inline styles, no CSS
  framework).
- `@wordspy/accounts/server`: `verifyAccountToken()` with `jose` and the service's JWKS.
- `@wordspy/accounts/apps`: the list of WordSpy apps (names, addresses, icons, themes) and the
  shared CSS variables. No React, no DOM.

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

## The WordSpy apps and shared theme

`@wordspy/accounts/apps` is the one list of WordSpy apps. The accounts service uses it to show
which game sent a player to sign in ("Sign in to Grabble", in Grabble's colours), and the games
use it to link to each other. **To add a game, add it to `WORDSPY_APPS` and release the kit**;
the tests check its colours for contrast and its values for CSS safety.

```ts
import { WORDSPY_APPS, findApp, getApp, themeCss } from "@wordspy/accounts/apps";

findApp("https://grabble.wordspy.ca/play"); // the Grabble entry (exact origin match), or null
getApp("4play").tagline;
img.src = app.icon; // a data: URL, so allow `img-src data:` in your CSP
```

Each app has `id`, `name`, `tagline`, `kind` (`"game"` or `"tool"`), `url`, `origins`, `icon`
(a square image as a `data:` URL: inline SVG, or WordSpy's own 64×64 PNG favicon; show it
with `border-radius: 22%` so they all match), and a `theme`.

### Shared CSS variables

Shared parts (the accounts pages, and later the kit's menus) read these CSS custom properties,
so they work with Tailwind, CSS Modules or plain CSS alike:

| Variable | Meaning |
| --- | --- |
| `--wordspy-bg`, `--wordspy-bg-ink` | Page background, and text drawn straight on it |
| `--wordspy-surface`, `--wordspy-ink`, `--wordspy-muted` | Cards, and body and secondary text on them |
| `--wordspy-border` | Borders and dividers |
| `--wordspy-accent`, `--wordspy-accent-ink` | Primary buttons, and their text |
| `--wordspy-accent-border` | Button outlines and the selected tab (usually the accent; Grabble's navy) |
| `--wordspy-link` | Links, secondary buttons and focus rings |
| `--wordspy-radius`, `--wordspy-border-width`, `--wordspy-shadow` | Shape of buttons and cards |
| `--wordspy-font-body`, `--wordspy-font-heading` | Font stacks |

Set them from your app's theme with `themeCss(theme)` (a stylesheet for `:root`, with a dark
block if the theme has dark colours) or `themeVariables(theme, scheme)` (an object for a React
`style`). If you load fonts with `next/font`, pass a resolver so the stack uses its variable:

```ts
const css = themeCss(getApp("grabble").theme, {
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
