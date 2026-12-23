// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AccountsUnavailableError,
  clearAccountCache,
  configureAccounts,
  getAccount,
  getAccountSnapshot,
  getAccountToken,
  getCachedAccount,
  parseMeResponse,
  signInUrl,
  signOutUrl,
  accountPageUrl,
  subscribeAccount,
} from "../src/index";
import { resetAccountState } from "../src/testing";

const ORIGIN = "http://localhost:3100";
const KEY = "wordspy-accounts:me:v1";
const user = { id: "u1", displayName: "Ada", avatarBgColor: "#16a34a", avatarTextColor: "#ffffff", roles: ["user"] };
const inOneDay = () => new Date(Date.now() + 86400000).toISOString();
const signedIn = () => ({ signedIn: true, user, sessionExpiresAt: inOneDay() });

function jwt(payload: Record<string, unknown>): string {
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${enc({ alg: "ES256" })}.${enc(payload)}.sig`;
}

let fetchMock: ReturnType<typeof vi.fn>;

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, "onLine", { configurable: true, get: () => online });
}

beforeEach(() => {
  resetAccountState();
  localStorage.clear();
  setOnline(true);
  fetchMock = vi.fn();
  configureAccounts({ accountsOrigin: `${ORIGIN}/`, fetch: fetchMock as unknown as typeof fetch, timeoutMs: 50 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getAccount", () => {
  it("fetches /api/me with credentials and caches a signed-in profile", async () => {
    fetchMock.mockResolvedValue(Response.json(signedIn()));
    const account = await getAccount();
    expect(fetchMock).toHaveBeenCalledWith(`${ORIGIN}/api/me`, expect.objectContaining({ credentials: "include" }));
    expect(account).toMatchObject({ signedIn: true, offline: false, user });
    expect(JSON.parse(localStorage.getItem(KEY)!).user.id).toBe("u1");
  });

  it("clears the cache when signed out", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    fetchMock.mockResolvedValue(Response.json({ signedIn: false }));
    expect(await getAccount()).toEqual({ signedIn: false, offline: false });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("uses the cache, flagged offline, when the network fails", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await getAccount()).toMatchObject({ signedIn: true, offline: true, user });
  });

  it("uses the cache on 5xx", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    fetchMock.mockResolvedValue(new Response("{}", { status: 503 }));
    expect(await getAccount()).toMatchObject({ signedIn: true, offline: true });
  });

  it("skips the network when the browser says it's offline", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    setOnline(false);
    expect(await getAccount()).toMatchObject({ signedIn: true, offline: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("treats an expired cached session as signed out", async () => {
    localStorage.setItem(KEY, JSON.stringify({ ...signedIn(), sessionExpiresAt: new Date(Date.now() - 1000).toISOString() }));
    fetchMock.mockRejectedValue(new TypeError("offline"));
    expect(await getAccount()).toEqual({ signedIn: false, offline: true });
    expect(getCachedAccount()).toBeNull();
  });

  it("times out slow requests and falls back", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    fetchMock.mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")))),
    );
    expect(await getAccount()).toMatchObject({ signedIn: true, offline: true });
  });

  it("ignores malformed responses and malformed cache", async () => {
    localStorage.setItem(KEY, "{not json");
    fetchMock.mockResolvedValue(Response.json({ signedIn: true, user: { id: 1 } }));
    expect(await getAccount()).toEqual({ signedIn: false, offline: true });
  });

  it("shares one request between concurrent callers", async () => {
    fetchMock.mockResolvedValue(Response.json(signedIn()));
    await Promise.all([getAccount(), getAccount(), getAccount()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("store and re-checks", () => {
  it("starts from the cache, then notifies subscribers", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    expect(getAccountSnapshot().account).toMatchObject({ signedIn: true, offline: false });
    const listener = vi.fn();
    const unsubscribe = subscribeAccount(listener);
    fetchMock.mockResolvedValue(Response.json({ signedIn: false }));
    await getAccount();
    expect(listener).toHaveBeenCalled();
    expect(getAccountSnapshot().account).toEqual({ signedIn: false, offline: false });
    unsubscribe();
  });

  it("re-checks on the online event", async () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    const unsubscribe = subscribeAccount(() => {});
    expect(await getAccount()).toMatchObject({ offline: true });
    fetchMock.mockResolvedValueOnce(Response.json(signedIn()));
    window.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(getAccountSnapshot().account).toMatchObject({ signedIn: true, offline: false }));
    unsubscribe();
  });

  it("flips a cached session to signed out when it expires", async () => {
    vi.useFakeTimers();
    localStorage.setItem(KEY, JSON.stringify({ ...signedIn(), sessionExpiresAt: new Date(Date.now() + 5000).toISOString() }));
    fetchMock.mockRejectedValue(new TypeError("offline"));
    const unsubscribe = subscribeAccount(() => {});
    await getAccount();
    expect(getAccountSnapshot().account).toMatchObject({ signedIn: true, offline: true });
    vi.advanceTimersByTime(6000);
    expect(getAccountSnapshot().account).toEqual({ signedIn: false, offline: true });
    unsubscribe();
  });

  it("follows other tabs through the storage event", () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    const unsubscribe = subscribeAccount(() => {});
    localStorage.removeItem(KEY);
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(getAccountSnapshot().account).toMatchObject({ signedIn: false });
    unsubscribe();
  });

  it("clearAccountCache removes the cache", () => {
    localStorage.setItem(KEY, JSON.stringify(signedIn()));
    clearAccountCache();
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe("getAccountToken", () => {
  it("fetches once and reuses until a minute before expiry", async () => {
    const token = jwt({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 900 });
    fetchMock.mockResolvedValue(Response.json({ token }));
    expect(await getAccountToken()).toBe(token);
    expect(await getAccountToken()).toBe(token);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${ORIGIN}/api/auth/token`, expect.objectContaining({ credentials: "include" }));
  });

  it("refreshes a token close to expiry", async () => {
    const old = jwt({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 30 });
    const fresh = jwt({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 900 });
    fetchMock.mockResolvedValueOnce(Response.json({ token: old })).mockResolvedValueOnce(Response.json({ token: fresh }));
    await getAccountToken();
    expect(await getAccountToken()).toBe(fresh);
  });

  it("returns null when signed out and throws when offline", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    expect(await getAccountToken()).toBeNull();
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(getAccountToken()).rejects.toBeInstanceOf(AccountsUnavailableError);
  });
});

describe("helpers", () => {
  it("builds sign-in/out URLs with returnTo", () => {
    expect(signInUrl("https://4play.wordspy.ca/x?y=1")).toBe(`${ORIGIN}/sign-in?returnTo=https%3A%2F%2F4play.wordspy.ca%2Fx%3Fy%3D1`);
    expect(signOutUrl("https://wordspy.ca/")).toBe(`${ORIGIN}/sign-out?returnTo=https%3A%2F%2Fwordspy.ca%2F`);
    expect(signInUrl()).toContain("returnTo=http%3A%2F%2Flocalhost");
  });

  it("builds the account page URL with returnTo", () => {
    expect(accountPageUrl("https://4play.wordspy.ca/")).toBe(`${ORIGIN}/account?returnTo=https%3A%2F%2F4play.wordspy.ca%2F`);
    expect(accountPageUrl()).toBe(`${ORIGIN}/account?returnTo=${encodeURIComponent(window.location.href)}`);
  });

  it("validates /api/me bodies", () => {
    expect(parseMeResponse({ signedIn: false })).toEqual({ signedIn: false });
    expect(parseMeResponse(signedIn())).toMatchObject({ signedIn: true });
    expect(parseMeResponse({ signedIn: true, user, sessionExpiresAt: "nope" })).toBeNull();
    expect(parseMeResponse(null)).toBeNull();
  });
});
