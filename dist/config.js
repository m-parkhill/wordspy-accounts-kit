export const DEFAULT_ACCOUNTS_ORIGIN = "https://accounts.wordspy.ca";
const DEFAULT_CONFIG = {
    accountsOrigin: DEFAULT_ACCOUNTS_ORIGIN,
    storageKey: "wordspy-accounts:me:v1",
    timeoutMs: 8000,
};
let config = { ...DEFAULT_CONFIG };
/** Call once at startup to override defaults, e.g. `configureAccounts({ accountsOrigin: "http://localhost:3100" })`. */
export function configureAccounts(options) {
    const accountsOrigin = options.accountsOrigin ? options.accountsOrigin.replace(/\/+$/, "") : config.accountsOrigin;
    config = { ...config, ...options, accountsOrigin };
}
export function getAccountsConfig() {
    return config;
}
/** Restores the default config, undoing every configureAccounts() call. Exposed via `@wordspy/accounts/testing`. */
export function resetAccountsConfig() {
    config = { ...DEFAULT_CONFIG };
}
function withReturnTo(path, returnTo) {
    const url = `${config.accountsOrigin}${path}`;
    const target = returnTo ?? (typeof window !== "undefined" ? window.location.href : undefined);
    return target ? `${url}?returnTo=${encodeURIComponent(target)}` : url;
}
/** Link to the sign-in page; returns to `returnTo` (default: the current page) afterwards. */
export function signInUrl(returnTo) {
    return withReturnTo("/sign-in", returnTo);
}
/** Link to the sign-out page; returns to `returnTo` (default: the current page) afterwards. */
export function signOutUrl(returnTo) {
    return withReturnTo("/sign-out", returnTo);
}
/**
 * Link to the account page (name, colours, passkeys, recovery code). The page shows a
 * "Back to <site>" link to `returnTo` (default: the current page), and signing out there
 * returns to it too.
 */
export function accountPageUrl(returnTo) {
    return withReturnTo("/account", returnTo);
}
