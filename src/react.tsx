import { useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { getAccount, getAccountSnapshot, subscribeAccount, type AccountSnapshot } from "./account.js";
import { accountPageUrl, signInUrl } from "./config.js";
import type { AccountState } from "./types.js";

const SERVER_SNAPSHOT: AccountSnapshot = { account: null, checking: false };
const getServerSnapshot = () => SERVER_SNAPSHOT;

export interface UseAccountResult {
  /** null until known. */
  account: AccountState | null;
  /** True while /api/me is being checked. */
  checking: boolean;
  /** Re-checks with the accounts service. */
  refresh: () => Promise<AccountState>;
}

/**
 * The current WordSpy account. Starts from the offline cache (if any) and
 * checks the accounts service on mount, when the browser comes back online,
 * and when the page becomes visible again.
 */
export function useAccount(): UseAccountResult {
  const snapshot = useSyncExternalStore(subscribeAccount, getAccountSnapshot, getServerSnapshot);
  useEffect(() => {
    void getAccount();
  }, []);
  return { account: snapshot.account, checking: snapshot.checking, refresh: getAccount };
}

export interface AccountButtonProps {
  /** Where sign-in returns to, and where the account page links back to. Default: the current page. */
  returnTo?: string;
  className?: string;
  style?: CSSProperties;
  /** Text for the signed-out link. Default "Sign in". */
  signInLabel?: string;
  /** Text for the offline badge. Default "offline". */
  offlineLabel?: string;
  /** Hide the display name and show only the avatar. */
  compact?: boolean;
}

const baseStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.5em",
  font: "inherit",
  color: "inherit",
  textDecoration: "none",
  lineHeight: 1.2,
};

const avatarStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "2em",
  height: "2em",
  borderRadius: "50%",
  fontWeight: 700,
  flex: "0 0 auto",
};

const badgeStyle: CSSProperties = {
  fontSize: "0.75em",
  padding: "0.1em 0.45em",
  borderRadius: "999px",
  border: "1px solid currentColor",
  opacity: 0.75,
};

function initial(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toUpperCase() : "?";
}

/**
 * Sign-in link when signed out; avatar and name (linking to the account page)
 * when signed in, with an "offline" badge when showing the cached profile.
 * Plain inline styles, no CSS framework. Renders nothing until the state is known.
 */
export function AccountButton({
  returnTo,
  className,
  style,
  signInLabel = "Sign in",
  offlineLabel = "offline",
  compact = false,
}: AccountButtonProps) {
  const { account } = useAccount();
  if (!account) return null;

  if (!account.signedIn) {
    if (account.offline) return null; // can't sign in without the network
    return (
      <a className={className} style={{ ...baseStyle, ...style }} href={signInUrl(returnTo)} data-wordspy-account="signed-out">
        {signInLabel}
      </a>
    );
  }

  const { user } = account;
  return (
    <a
      className={className}
      style={{ ...baseStyle, ...style }}
      href={accountPageUrl(returnTo)}
      title={account.offline ? `${user.displayName} (${offlineLabel})` : user.displayName}
      data-wordspy-account={account.offline ? "offline" : "signed-in"}
    >
      <span
        aria-hidden="true"
        style={{ ...avatarStyle, background: user.avatarBgColor ?? "#6366f1", color: user.avatarTextColor ?? "#ffffff" }}
      >
        {initial(user.displayName)}
      </span>
      {compact ? null : <span>{user.displayName}</span>}
      {account.offline ? <span style={badgeStyle}>{offlineLabel}</span> : null}
    </a>
  );
}

export default AccountButton;
