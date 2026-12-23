// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { configureAccounts, DEFAULT_ACCOUNTS_ORIGIN, getAccount, getAccountSnapshot, getAccountsConfig } from "../src/index";
import { __resetAccountStateForTests } from "../src/account";
import { resetAccounts, resetAccountsConfig, resetAccountState } from "../src/testing";

const user = { id: "u1", displayName: "Ada", avatarBgColor: null, avatarTextColor: null, roles: ["user"] };
const signedIn = () => ({ signedIn: true, user, sessionExpiresAt: new Date(Date.now() + 86400000).toISOString() });

afterEach(() => resetAccounts());

describe("@wordspy/accounts/testing", () => {
  it("resetAccountState forgets the in-memory account", async () => {
    configureAccounts({ fetch: vi.fn().mockResolvedValue(Response.json({ signedIn: false })) as unknown as typeof fetch });
    await getAccount();
    expect(getAccountSnapshot().account).toEqual({ signedIn: false, offline: false });
    resetAccountState();
    expect(getAccountSnapshot().account).toBeNull();
  });

  it("keeps the old internal name working", () => {
    expect(__resetAccountStateForTests).toBe(resetAccountState);
  });

  it("resetAccountsConfig restores the defaults", () => {
    configureAccounts({ accountsOrigin: "http://localhost:3100/", timeoutMs: 5, fetch: vi.fn() as unknown as typeof fetch });
    resetAccountsConfig();
    expect(getAccountsConfig()).toEqual({ accountsOrigin: DEFAULT_ACCOUNTS_ORIGIN, storageKey: "wordspy-accounts:me:v1", timeoutMs: 8000 });
  });

  it("resetAccounts also clears the cache, including under a custom storage key", async () => {
    configureAccounts({ storageKey: "custom", fetch: vi.fn().mockResolvedValue(Response.json(signedIn())) as unknown as typeof fetch });
    await getAccount();
    expect(localStorage.getItem("custom")).not.toBeNull();
    resetAccounts();
    expect(localStorage.getItem("custom")).toBeNull();
    expect(getAccountsConfig().storageKey).toBe("wordspy-accounts:me:v1");
    expect(getAccountSnapshot().account).toBeNull();
  });
});
