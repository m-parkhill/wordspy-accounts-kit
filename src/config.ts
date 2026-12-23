export const DEFAULT_ACCOUNTS_ORIGIN = "https://accounts.wordspy.ca";

export interface AccountsConfig {
  /** Origin of the accounts service. Default https://accounts.wordspy.ca; use http://localhost:3100 in dev. */
  accountsOrigin: string;
  /** localStorage key for the offline cache. */
  storageKey: string;
  /** How long to wait for /api/me before falling back to the cache. */
  timeoutMs: number;
  /** Injected fetch (tests, or a custom implementation). Defaults to globalThis.fetch. */
  fetch?: typeof fetch;
}

const DEFAULT_CONFIG: AccountsConfig = {
  accountsOrigin: DEFAULT_ACCOUNTS_ORIGIN,
  storageKey: "wordspy-accounts:me:v1",
  timeoutMs: 8000,
};

let config: AccountsConfig = { ...DEFAULT_CONFIG };

/** Call once at startup to override defaults, e.g. `configureAccounts({ accountsOrigin: "http://localhost:3100" })`. */
export function configureAccounts(options: Partial<AccountsConfig>): void {
  const accountsOrigin = options.accountsOrigin ? options.accountsOrigin.replace(/\/+$/, "") : config.accountsOrigin;
  config = { ...config, ...options, accountsOrigin };
}

export function getAccountsConfig(): AccountsConfig {
  return config;
}

/** Restores the default config, undoing every configureAccounts() call. Exposed via `@wordspy/accounts/testing`. */
export function resetAccountsConfig(): void {
  config = { ...DEFAULT_CONFIG };
}

function withReturnTo(path: string, returnTo?: string): string {
  const url = `${config.accountsOrigin}${path}`;
  const target = returnTo ?? (typeof window !== "undefined" ? window.location.href : undefined);
  return target ? `${url}?returnTo=${encodeURIComponent(target)}` : url;
}

/** Link to the sign-in page; returns to `returnTo` (default: the current page) afterwards. */
export function signInUrl(returnTo?: string): string {
  return withReturnTo("/sign-in", returnTo);
}

/** Link to the sign-out page; returns to `returnTo` (default: the current page) afterwards. */
export function signOutUrl(returnTo?: string): string {
  return withReturnTo("/sign-out", returnTo);
}

/**
 * Link to the account page (name, colours, passkeys, recovery code). The page shows a
 * "Back to <site>" link to `returnTo` (default: the current page), and signing out there
 * returns to it too.
 */
export function accountPageUrl(returnTo?: string): string {
  return withReturnTo("/account", returnTo);
}
