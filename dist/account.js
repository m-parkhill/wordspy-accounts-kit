import { getAccountsConfig } from "./config.js";
const MAX_TIMEOUT = 2147483647; // setTimeout's limit (~24.8 days)
let snapshot = { account: null, checking: false };
let initialised = false;
let inflight = null;
let expiryTimer = null;
let token = null;
const listeners = new Set();
let detachWindowListeners = null;
// ---------------------------------------------------------------------------
// Cache
function storage() {
    try {
        return typeof window !== "undefined" && window.localStorage ? window.localStorage : null;
    }
    catch {
        return null; // e.g. blocked storage
    }
}
function isUser(value) {
    if (!value || typeof value !== "object")
        return false;
    const u = value;
    return (typeof u.id === "string" &&
        typeof u.displayName === "string" &&
        (u.avatarBgColor === null || typeof u.avatarBgColor === "string") &&
        (u.avatarTextColor === null || typeof u.avatarTextColor === "string") &&
        Array.isArray(u.roles) &&
        u.roles.every((r) => typeof r === "string"));
}
/** Validates an /api/me body. Returns null for anything malformed. */
export function parseMeResponse(value) {
    if (!value || typeof value !== "object")
        return null;
    const v = value;
    if (v.signedIn === false)
        return { signedIn: false };
    if (v.signedIn !== true || !isUser(v.user) || typeof v.sessionExpiresAt !== "string")
        return null;
    if (Number.isNaN(Date.parse(v.sessionExpiresAt)))
        return null;
    return { signedIn: true, user: v.user, sessionExpiresAt: v.sessionExpiresAt };
}
function readCache() {
    const store = storage();
    if (!store)
        return null;
    try {
        const raw = store.getItem(getAccountsConfig().storageKey);
        if (!raw)
            return null;
        const parsed = parseMeResponse(JSON.parse(raw));
        return parsed && parsed.signedIn ? parsed : null;
    }
    catch {
        return null;
    }
}
function writeCache(me) {
    const store = storage();
    if (!store)
        return;
    try {
        if (me.signedIn)
            store.setItem(getAccountsConfig().storageKey, JSON.stringify(me));
        else
            store.removeItem(getAccountsConfig().storageKey);
    }
    catch {
        // quota or privacy mode: the cache is best-effort
    }
}
/** Removes the cached profile (e.g. after the player signs out in this app). */
export function clearAccountCache() {
    writeCache({ signedIn: false });
    token = null;
}
function isExpired(sessionExpiresAt, now = Date.now()) {
    return now >= Date.parse(sessionExpiresAt);
}
/**
 * The cached account, if there is one that hasn't expired. Synchronous, so it
 * suits a first render. Returns signed-in (offline: false) or null.
 */
export function getCachedAccount() {
    const cached = readCache();
    if (!cached || isExpired(cached.sessionExpiresAt))
        return null;
    return { ...cached, offline: false };
}
// ---------------------------------------------------------------------------
// Store
function emit() {
    listeners.forEach((listener) => listener());
}
function sameAccount(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}
function setSnapshot(next) {
    if (next.checking === snapshot.checking && sameAccount(next.account, snapshot.account))
        return;
    snapshot = next;
    scheduleExpiry();
    emit();
}
/** Flips a cached signed-in state to signed out when its session expires. */
function scheduleExpiry() {
    if (expiryTimer)
        clearTimeout(expiryTimer);
    expiryTimer = null;
    const account = snapshot.account;
    if (!account || !account.signedIn)
        return;
    const delay = Date.parse(account.sessionExpiresAt) - Date.now();
    if (delay <= 0) {
        snapshot = { ...snapshot, account: { signedIn: false, offline: account.offline } };
        token = null;
        emit();
        return;
    }
    expiryTimer = setTimeout(scheduleExpiry, Math.min(delay, MAX_TIMEOUT));
}
function ensureInitialised() {
    if (initialised)
        return;
    initialised = true;
    snapshot = { account: getCachedAccount(), checking: false };
}
/** Current state without a network call. Stable between changes (for useSyncExternalStore). */
export function getAccountSnapshot() {
    ensureInitialised();
    return snapshot;
}
function attachWindowListeners() {
    if (detachWindowListeners || typeof window === "undefined")
        return;
    const recheck = () => {
        void getAccount();
    };
    const onVisibility = () => {
        if (document.visibilityState === "visible")
            recheck();
    };
    const onStorage = (event) => {
        // Another tab updated or cleared the cache.
        if (event.key !== getAccountsConfig().storageKey)
            return;
        const cached = getCachedAccount();
        setSnapshot({ ...snapshot, account: cached ?? { signedIn: false, offline: snapshot.account?.offline ?? false } });
    };
    window.addEventListener("online", recheck);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("storage", onStorage);
    detachWindowListeners = () => {
        window.removeEventListener("online", recheck);
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("storage", onStorage);
        detachWindowListeners = null;
    };
}
/**
 * Subscribes to account changes. The first subscriber also starts the
 * online/visibility re-checks. Returns an unsubscribe function.
 */
export function subscribeAccount(listener) {
    ensureInitialised();
    listeners.add(listener);
    attachWindowListeners();
    return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && detachWindowListeners)
            detachWindowListeners();
    };
}
// ---------------------------------------------------------------------------
// Network
async function fetchWithTimeout(url, init) {
    const { fetch: injected, timeoutMs } = getAccountsConfig();
    const doFetch = injected ?? globalThis.fetch.bind(globalThis);
    // AbortSignal.timeout() is Safari 16+, so use a controller and a timer.
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
        return await doFetch(url, { ...init, signal: controller ? controller.signal : undefined });
    }
    finally {
        if (timer)
            clearTimeout(timer);
    }
}
function offlineFallback() {
    const cached = readCache();
    if (cached && !isExpired(cached.sessionExpiresAt))
        return { ...cached, offline: true };
    return { signedIn: false, offline: true };
}
async function checkAccount() {
    if (typeof navigator !== "undefined" && navigator.onLine === false)
        return offlineFallback();
    try {
        const res = await fetchWithTimeout(`${getAccountsConfig().accountsOrigin}/api/me`, {
            method: "GET",
            credentials: "include",
            headers: { Accept: "application/json" },
            cache: "no-store",
        });
        if (!res.ok)
            return offlineFallback();
        const me = parseMeResponse(await res.json());
        if (!me)
            return offlineFallback();
        writeCache(me);
        if (!me.signedIn || (token && token.userId !== me.user.id))
            token = null;
        return me.signedIn ? { ...me, offline: false } : { signedIn: false, offline: false };
    }
    catch {
        return offlineFallback();
    }
}
/**
 * Checks the account with the accounts service, falling back to the offline
 * cache when it can't be reached. Concurrent calls share one request.
 */
export function getAccount() {
    ensureInitialised();
    if (inflight)
        return inflight;
    setSnapshot({ ...snapshot, checking: true });
    inflight = checkAccount()
        .then((account) => {
        setSnapshot({ account, checking: false });
        return account;
    })
        .finally(() => {
        inflight = null;
    });
    return inflight;
}
/** Reads exp/sub without verifying (the server verifies; this only schedules reuse). */
function decodeClaims(jwt) {
    const part = jwt.split(".")[1];
    if (!part)
        return null;
    try {
        const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64 + "===".slice((base64.length + 3) % 4);
        const payload = JSON.parse(atob(padded));
        if (typeof payload.exp !== "number" || typeof payload.sub !== "string")
            return null;
        return { exp: payload.exp, sub: payload.sub };
    }
    catch {
        return null;
    }
}
/** Thrown by getAccountToken() when the accounts service can't be reached. */
export class AccountsUnavailableError extends Error {
    constructor(message = "The accounts service is unavailable.") {
        super(message);
        this.name = "AccountsUnavailableError";
    }
}
/**
 * A short-lived (15 min) JWT for the signed-in player, for calls to your own
 * server, which verifies it with `verifyAccountToken()` from
 * `@wordspy/accounts/server`. Kept in memory only and reused until a minute
 * before it expires.
 *
 * Returns null when signed out. Throws AccountsUnavailableError when offline.
 */
export async function getAccountToken() {
    const now = Math.floor(Date.now() / 1000);
    if (token && token.exp - 60 > now)
        return token.value;
    let res;
    try {
        res = await fetchWithTimeout(`${getAccountsConfig().accountsOrigin}/api/auth/token`, {
            method: "GET",
            credentials: "include",
            headers: { Accept: "application/json" },
            cache: "no-store",
        });
    }
    catch {
        throw new AccountsUnavailableError();
    }
    if (res.status === 401) {
        token = null;
        if (snapshot.account && snapshot.account.signedIn)
            void getAccount(); // session ended elsewhere
        return null;
    }
    if (!res.ok)
        throw new AccountsUnavailableError();
    const body = (await res.json().catch(() => null));
    const value = body && typeof body.token === "string" ? body.token : null;
    const claims = value ? decodeClaims(value) : null;
    if (!value || !claims)
        throw new AccountsUnavailableError("The accounts service returned an invalid token.");
    token = { value, exp: claims.exp, userId: claims.sub };
    return value;
}
/**
 * Resets the in-memory account state (snapshot, in-flight request, token, timers, listeners).
 * Public as `resetAccountState` from `@wordspy/accounts/testing`.
 */
export function resetAccountState() {
    snapshot = { account: null, checking: false };
    initialised = false;
    inflight = null;
    token = null;
    if (expiryTimer)
        clearTimeout(expiryTimer);
    expiryTimer = null;
    listeners.clear();
    if (detachWindowListeners)
        detachWindowListeners();
}
/** @deprecated Old internal name; use `resetAccountState` from `@wordspy/accounts/testing`. */
export const __resetAccountStateForTests = resetAccountState;
