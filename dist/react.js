import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useSyncExternalStore } from "react";
import { getAccount, getAccountSnapshot, subscribeAccount } from "./account.js";
import { accountPageUrl, signInUrl } from "./config.js";
const SERVER_SNAPSHOT = { account: null, checking: false };
const getServerSnapshot = () => SERVER_SNAPSHOT;
/**
 * The current WordSpy account. Starts from the offline cache (if any) and
 * checks the accounts service on mount, when the browser comes back online,
 * and when the page becomes visible again.
 */
export function useAccount() {
    const snapshot = useSyncExternalStore(subscribeAccount, getAccountSnapshot, getServerSnapshot);
    useEffect(() => {
        void getAccount();
    }, []);
    return { account: snapshot.account, checking: snapshot.checking, refresh: getAccount };
}
const baseStyle = {
    display: "inline-flex",
    alignItems: "center",
    gap: "0.5em",
    font: "inherit",
    color: "inherit",
    textDecoration: "none",
    lineHeight: 1.2,
};
const avatarStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "2em",
    height: "2em",
    borderRadius: "50%",
    fontWeight: 700,
    flex: "0 0 auto",
};
const badgeStyle = {
    fontSize: "0.75em",
    padding: "0.1em 0.45em",
    borderRadius: "999px",
    border: "1px solid currentColor",
    opacity: 0.75,
};
function initial(name) {
    const first = Array.from(name.trim())[0];
    return first ? first.toUpperCase() : "?";
}
/**
 * Sign-in link when signed out; avatar and name (linking to the account page)
 * when signed in, with an "offline" badge when showing the cached profile.
 * Plain inline styles, no CSS framework. Renders nothing until the state is known.
 */
export function AccountButton({ returnTo, className, style, signInLabel = "Sign in", offlineLabel = "offline", compact = false, }) {
    const { account } = useAccount();
    if (!account)
        return null;
    if (!account.signedIn) {
        if (account.offline)
            return null; // can't sign in without the network
        return (_jsx("a", { className: className, style: { ...baseStyle, ...style }, href: signInUrl(returnTo), "data-wordspy-account": "signed-out", children: signInLabel }));
    }
    const { user } = account;
    return (_jsxs("a", { className: className, style: { ...baseStyle, ...style }, href: accountPageUrl(returnTo), title: account.offline ? `${user.displayName} (${offlineLabel})` : user.displayName, "data-wordspy-account": account.offline ? "offline" : "signed-in", children: [_jsx("span", { "aria-hidden": "true", style: { ...avatarStyle, background: user.avatarBgColor ?? "#6366f1", color: user.avatarTextColor ?? "#ffffff" }, children: initial(user.displayName) }), compact ? null : _jsx("span", { children: user.displayName }), account.offline ? _jsx("span", { style: badgeStyle, children: offlineLabel }) : null] }));
}
export default AccountButton;
