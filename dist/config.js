export const DEFAULT_ACCOUNTS_ORIGIN = "https://accounts.wordspy.ca";
let config = {
    accountsOrigin: DEFAULT_ACCOUNTS_ORIGIN,
    storageKey: "wordspy-accounts:me:v1",
    timeoutMs: 8000,
};
/** Call once at startup to override defaults, e.g. `configureAccounts({ accountsOrigin: "http://localhost:3100" })`. */
export function configureAccounts(options) {
    const accountsOrigin = options.accountsOrigin ? options.accountsOrigin.replace(/\/+$/, "") : config.accountsOrigin;
    config = { ...config, ...options, accountsOrigin };
}
export function getAccountsConfig() {
    return config;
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
/** Link to the account page (name, colours, passkeys, recovery code). */
export function accountPageUrl() {
    return `${config.accountsOrigin}/account`;
}
