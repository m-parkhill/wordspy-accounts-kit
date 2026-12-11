/** Public profile returned by the accounts service. No email or personal data. */
export interface AccountUser {
    id: string;
    displayName: string;
    avatarBgColor: string | null;
    avatarTextColor: string | null;
    roles: string[];
}
/** Body of `GET /api/me` on the accounts service. */
export type MeResponse = {
    signedIn: false;
} | {
    signedIn: true;
    user: AccountUser;
    sessionExpiresAt: string;
};
/**
 * What the app should show.
 *
 * `offline: true` means the accounts service couldn't be reached and this came
 * from the local cache. A cached signed-in state is display-only: never use it
 * as proof of identity (get a token with `getAccountToken()` for that).
 */
export type AccountState = {
    signedIn: true;
    user: AccountUser;
    sessionExpiresAt: string;
    offline: boolean;
} | {
    signedIn: false;
    offline: boolean;
};
