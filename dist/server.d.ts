import { type JWTVerifyGetKey } from "jose";
export interface VerifyAccountTokenOptions {
    /** Accounts service origin. Default https://accounts.wordspy.ca. */
    accountsOrigin?: string;
    /** Expected `iss`. Default: accountsOrigin. */
    issuer?: string;
    /** Expected `aud`. Default "wordspy". */
    audience?: string | string[];
    /** JWKS URL. Default `${accountsOrigin}/.well-known/jwks.json`. */
    jwksUrl?: string;
    /** Allowed clock skew in seconds. Default 30. */
    clockTolerance?: number;
    /** Custom key resolver (tests). */
    keys?: JWTVerifyGetKey;
}
export interface VerifiedAccount {
    id: string;
    displayName: string;
    roles: string[];
    isAdmin: boolean;
    /** Token expiry, seconds since the epoch. */
    expiresAt: number;
}
export declare class InvalidAccountTokenError extends Error {
    constructor(message: string, options?: {
        cause?: unknown;
    });
}
/**
 * Verifies a token from `getAccountToken()` (signature via the accounts
 * service's JWKS, issuer, audience, expiry, ES256) and returns the player.
 * Throws InvalidAccountTokenError otherwise.
 */
export declare function verifyAccountToken(token: string, options?: VerifyAccountTokenOptions): Promise<VerifiedAccount>;
/** Extracts a bearer token from an `Authorization` header, or null. */
export declare function getBearerToken(request: {
    headers: {
        get(name: string): string | null;
    };
}): string | null;
