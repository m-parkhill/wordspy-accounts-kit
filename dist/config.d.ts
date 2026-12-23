export declare const DEFAULT_ACCOUNTS_ORIGIN = "https://accounts.wordspy.ca";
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
/** Call once at startup to override defaults, e.g. `configureAccounts({ accountsOrigin: "http://localhost:3100" })`. */
export declare function configureAccounts(options: Partial<AccountsConfig>): void;
export declare function getAccountsConfig(): AccountsConfig;
/** Restores the default config, undoing every configureAccounts() call. Exposed via `@wordspy/accounts/testing`. */
export declare function resetAccountsConfig(): void;
/** Link to the sign-in page; returns to `returnTo` (default: the current page) afterwards. */
export declare function signInUrl(returnTo?: string): string;
/** Link to the sign-out page; returns to `returnTo` (default: the current page) afterwards. */
export declare function signOutUrl(returnTo?: string): string;
/**
 * Link to the account page (name, colours, passkeys, recovery code). The page shows a
 * "Back to <site>" link to `returnTo` (default: the current page), and signing out there
 * returns to it too.
 */
export declare function accountPageUrl(returnTo?: string): string;
