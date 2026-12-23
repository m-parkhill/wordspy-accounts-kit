import type { AccountState, MeResponse } from "./types.js";
/**
 * Framework-agnostic account store with an offline cache.
 *
 * Offline-mode contract (same as DEVELOPMENT.md in wordspy-accounts):
 * - Every successful /api/me response is cached in localStorage (signed out clears it).
 * - If /api/me can't be reached, the cached profile is used, flagged `offline: true`,
 *   but only until its `sessionExpiresAt`; after that it counts as signed out.
 * - The cache is display-only. Anything that needs identity must use getAccountToken().
 * - On the `online` event and when the page becomes visible again, /api/me is re-checked.
 */
export interface AccountSnapshot {
    /** null until the first check (or a valid cached copy) is available. */
    account: AccountState | null;
    /** True while a request to /api/me is in flight. */
    checking: boolean;
}
type Listener = () => void;
/** Validates an /api/me body. Returns null for anything malformed. */
export declare function parseMeResponse(value: unknown): MeResponse | null;
/** Removes the cached profile (e.g. after the player signs out in this app). */
export declare function clearAccountCache(): void;
/**
 * The cached account, if there is one that hasn't expired. Synchronous, so it
 * suits a first render. Returns signed-in (offline: false) or null.
 */
export declare function getCachedAccount(): AccountState | null;
/** Current state without a network call. Stable between changes (for useSyncExternalStore). */
export declare function getAccountSnapshot(): AccountSnapshot;
/**
 * Subscribes to account changes. The first subscriber also starts the
 * online/visibility re-checks. Returns an unsubscribe function.
 */
export declare function subscribeAccount(listener: Listener): () => void;
/**
 * Checks the account with the accounts service, falling back to the offline
 * cache when it can't be reached. Concurrent calls share one request.
 */
export declare function getAccount(): Promise<AccountState>;
/** Thrown by getAccountToken() when the accounts service can't be reached. */
export declare class AccountsUnavailableError extends Error {
    constructor(message?: string);
}
/**
 * A short-lived (15 min) JWT for the signed-in player, for calls to your own
 * server, which verifies it with `verifyAccountToken()` from
 * `@wordspy/accounts/server`. Kept in memory only and reused until a minute
 * before it expires.
 *
 * Returns null when signed out. Throws AccountsUnavailableError when offline.
 */
export declare function getAccountToken(): Promise<string | null>;
/**
 * Resets the in-memory account state (snapshot, in-flight request, token, timers, listeners).
 * Public as `resetAccountState` from `@wordspy/accounts/testing`.
 */
export declare function resetAccountState(): void;
/** @deprecated Old internal name; use `resetAccountState` from `@wordspy/accounts/testing`. */
export declare const __resetAccountStateForTests: typeof resetAccountState;
export {};
