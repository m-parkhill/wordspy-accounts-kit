import { type CSSProperties } from "react";
import type { AccountState } from "./types.js";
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
export declare function useAccount(): UseAccountResult;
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
/**
 * Sign-in link when signed out; avatar and name (linking to the account page)
 * when signed in, with an "offline" badge when showing the cached profile.
 * Plain inline styles, no CSS framework. Renders nothing until the state is known.
 */
export declare function AccountButton({ returnTo, className, style, signInLabel, offlineLabel, compact, }: AccountButtonProps): import("react").JSX.Element | null;
export default AccountButton;
