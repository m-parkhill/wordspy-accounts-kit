// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureAccounts } from "../src/index";
import { resetAccountState } from "../src/testing";
import { AccountButton, useAccount } from "../src/react";

const KEY = "wordspy-accounts:me:v1";
const user = { id: "u1", displayName: "ada", avatarBgColor: "#16a34a", avatarTextColor: "#ffffff", roles: ["user"] };
const me = () => ({ signedIn: true, user, sessionExpiresAt: new Date(Date.now() + 86400000).toISOString() });
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  resetAccountState();
  localStorage.clear();
  fetchMock = vi.fn();
  configureAccounts({ accountsOrigin: "http://localhost:3100", fetch: fetchMock as unknown as typeof fetch, timeoutMs: 50 });
});

afterEach(() => cleanup());

describe("AccountButton", () => {
  it("shows a sign-in link when signed out", async () => {
    fetchMock.mockResolvedValue(Response.json({ signedIn: false }));
    render(<AccountButton returnTo="https://4play.wordspy.ca/" />);
    const link = await screen.findByText("Sign in");
    expect(link.getAttribute("href")).toBe("http://localhost:3100/sign-in?returnTo=https%3A%2F%2F4play.wordspy.ca%2F");
  });

  it("shows the avatar and name when signed in", async () => {
    fetchMock.mockResolvedValue(Response.json(me()));
    render(<AccountButton />);
    expect(await screen.findByText("ada")).toBeTruthy();
    expect(screen.getByText("A")).toBeTruthy();
    expect(screen.queryByText("offline")).toBeNull();
    expect(screen.getByText("ada").closest("a")!.getAttribute("href")).toBe(
      `http://localhost:3100/account?returnTo=${encodeURIComponent(window.location.href)}`,
    );
  });

  it("passes returnTo to the account page link when signed in", async () => {
    fetchMock.mockResolvedValue(Response.json(me()));
    render(<AccountButton returnTo="https://4play.wordspy.ca/play" />);
    expect((await screen.findByText("ada")).closest("a")!.getAttribute("href")).toBe(
      "http://localhost:3100/account?returnTo=https%3A%2F%2F4play.wordspy.ca%2Fplay",
    );
  });

  it("shows the cached profile with an offline badge when the network is down", async () => {
    localStorage.setItem(KEY, JSON.stringify(me()));
    fetchMock.mockRejectedValue(new TypeError("offline"));
    render(<AccountButton />);
    expect(await screen.findByText("offline")).toBeTruthy();
    expect(screen.getByText("ada")).toBeTruthy();
  });

  it("renders nothing when signed out and offline", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    const { container } = render(<AccountButton />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(container.innerHTML).toBe("");
  });
});

describe("useAccount", () => {
  it("exposes the account and a refresh function", async () => {
    fetchMock.mockResolvedValue(Response.json(me()));
    let result: ReturnType<typeof useAccount> | null = null;
    function Probe() {
      result = useAccount();
      return null;
    }
    render(<Probe />);
    await vi.waitFor(() => expect(result!.account).toMatchObject({ signedIn: true }));
    fetchMock.mockResolvedValue(Response.json({ signedIn: false }));
    await act(async () => {
      await result!.refresh();
    });
    expect(result!.account).toEqual({ signedIn: false, offline: false });
  });
});
