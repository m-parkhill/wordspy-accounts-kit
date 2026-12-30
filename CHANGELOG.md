# Changelog

All notable changes to `@wordspy/accounts`. Versions are git tags (`vX.Y.Z`); apps install a
tag's tarball (see the README).

## 1.1.0

- **New `@wordspy/accounts/apps` subpath: the app manifest.** Each app serves
  `/wordspy-app.json` (`APP_MANIFEST_PATH`) describing its name, tagline, icon and theme;
  `defineAppManifest()` types it and `parseAppManifest()` checks it (required fields, same-origin
  URLs, hex colours with WCAG AA contrast via `contrastRatio()`, simple lengths and shadows,
  `KNOWN_FONTS`). The accounts service reads these to show which game sent a player, in its
  colours, and serves the list at `GET /api/apps` (`AppsResponse`, `ListedApp`).
- **Shared CSS variables** (`--wordspy-bg`, `--wordspy-accent`, …; see the README) and
  `themeVariables()` / `themeCss()` to set them from a theme, in any CSS framework.

## 1.0.1

- **New `@wordspy/accounts/testing` subpath** for apps' own tests: `resetAccountState()` (in-memory
  state, token, timers, listeners), `resetAccountsConfig()` (undo `configureAccounts()`), and
  `resetAccounts()` (both, plus the `localStorage` cache). The old internal
  `__resetAccountStateForTests` still works but is deprecated.
- **`accountPageUrl(returnTo?)`** now adds `returnTo`, defaulting to the current page in a
  browser, like `signInUrl()` and `signOutUrl()`. The account page shows a "Back to <site>"
  link and signing out there returns to that page (needs the matching accounts-service release).
- **`<AccountButton/>`**'s signed-in link passes the current page (or its `returnTo` prop) to the
  account page.
- **Install from a pinned tarball URL** instead of `github:…#v1`; see the README for why.

## 1.0.0

- First release: `getAccount()` with an offline cache, sign-in/out links, `getAccountToken()`,
  `useAccount()` and `<AccountButton/>`, and `verifyAccountToken()` for servers.
