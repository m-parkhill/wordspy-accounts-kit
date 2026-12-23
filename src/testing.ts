/**
 * Helpers for apps' own tests (Vitest, Jest, etc.). Not for production code.
 *
 * ```ts
 * import { resetAccounts } from "@wordspy/accounts/testing";
 * beforeEach(() => resetAccounts());
 * ```
 */
import { clearAccountCache, resetAccountState } from "./account.js";
import { resetAccountsConfig } from "./config.js";

export { resetAccountState, resetAccountsConfig };

/**
 * Everything at once: the in-memory state, the config (back to defaults) and the
 * localStorage cache. Clears the cache before resetting the config, so a custom
 * `storageKey` is cleared too.
 */
export function resetAccounts(): void {
  resetAccountState();
  clearAccountCache();
  resetAccountsConfig();
}
