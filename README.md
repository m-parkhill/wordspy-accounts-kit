# @wordspy/accounts

Client and server helpers for the shared WordSpy account service (`accounts.wordspy.ca`, repo
`wordspy-accounts`). Accounts are optional: games must work signed out. This kit only shows who's
signed in, links to sign-in/out, and lets your server check identity.

- `@wordspy/accounts`: framework-agnostic `getAccount()` with an offline cache, sign-in/out
  links, `getAccountToken()`.
- `@wordspy/accounts/react`: `useAccount()` and `<AccountButton/>` (inline styles, no CSS
  framework).
- `@wordspy/accounts/server`: `verifyAccountToken()` with `jose` and the service's JWKS.

Works on Safari 15 / iOS 15 (same `browserslist` and lint rules as the games).

## Install

It's installed straight from GitHub; there's no npm publish step. The built JavaScript and type
declarations in `dist/` are committed, so installing needs no build (and no `prepare` script,
which is slower and more fragile for git dependencies on Vercel).

```jsonc
// package.json
"dependencies": {
  "@wordspy/accounts": "github:m-parkhill/wordspy-accounts-kit#v1"
}
```

`#v1` is a tag (or branch) pointing at the latest 1.x release. React (18+) is an optional peer
dependency, needed only for `@wordspy/accounts/react`.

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
import { getAccount, signInUrl, signOutUrl, subscribeAccount, getAccountSnapshot } from "@wordspy/accounts";

const account = await getAccount();
if (account.signedIn) {
  show(account.user.displayName, account.user.avatarBgColor, account.user.avatarTextColor);
  if (account.offline) showOfflineBadge();
} else if (!account.offline) {
  link.href = signInUrl(); // returns to the current page afterwards
}

// Live updates (online again, page visible again, other tabs):
const unsubscribe = subscribeAccount(() => render(getAccountSnapshot().account));
```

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
nothing until the state is known, and nothing when signed out and offline.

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

1. Bump `version` in `package.json`, run `npm run verify`, commit (including `dist/`).
2. On `main`, tag `vX.Y.Z` and move the major tag: `git tag -f v1 && git push -f origin v1 vX.Y.Z`.
3. In each app, `npm update @wordspy/accounts` (or reinstall) to pick up the new commit.

### Safari 15

The source is compiled to ES2020 by `tsc`, which downlevels syntax but not APIs. Lint blocks the
common traps (`Array#at`, `findLast`, `toSorted`, `structuredClone`, `Object.groupBy`,
`Promise.withResolvers`, `AbortSignal.timeout`, regex lookbehind…). Timeouts use
`AbortController` + `setTimeout` since `AbortSignal.timeout` is Safari 16+. The server entry is
Node-only and exempt.

## License

MIT. See [LICENSE](LICENSE).
