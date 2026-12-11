import { createRemoteJWKSet, jwtVerify } from "jose";
import { DEFAULT_ACCOUNTS_ORIGIN } from "./config.js";
export class InvalidAccountTokenError extends Error {
    constructor(message, options) {
        super(message, options);
        this.name = "InvalidAccountTokenError";
    }
}
const jwksCache = new Map();
function remoteKeys(url) {
    let keys = jwksCache.get(url);
    if (!keys) {
        keys = createRemoteJWKSet(new URL(url), { cacheMaxAge: 10 * 60 * 1000, cooldownDuration: 30 * 1000 });
        jwksCache.set(url, keys);
    }
    return keys;
}
/**
 * Verifies a token from `getAccountToken()` (signature via the accounts
 * service's JWKS, issuer, audience, expiry, ES256) and returns the player.
 * Throws InvalidAccountTokenError otherwise.
 */
export async function verifyAccountToken(token, options = {}) {
    const origin = (options.accountsOrigin ?? DEFAULT_ACCOUNTS_ORIGIN).replace(/\/+$/, "");
    const keys = options.keys ?? remoteKeys(options.jwksUrl ?? `${origin}/.well-known/jwks.json`);
    let payload;
    try {
        ({ payload } = await jwtVerify(token, keys, {
            issuer: options.issuer ?? origin,
            audience: options.audience ?? "wordspy",
            algorithms: ["ES256"],
            clockTolerance: options.clockTolerance ?? 30,
            requiredClaims: ["sub", "exp", "iat"],
        }));
    }
    catch (err) {
        throw new InvalidAccountTokenError("Invalid account token.", { cause: err });
    }
    const sub = payload.sub;
    const roles = Array.isArray(payload.roles) ? payload.roles.filter((r) => typeof r === "string") : [];
    if (typeof sub !== "string" || !sub)
        throw new InvalidAccountTokenError("Token has no subject.");
    return {
        id: sub,
        displayName: typeof payload.displayName === "string" ? payload.displayName : "",
        roles,
        isAdmin: roles.indexOf("admin") !== -1,
        expiresAt: payload.exp,
    };
}
/** Extracts a bearer token from an `Authorization` header, or null. */
export function getBearerToken(request) {
    const header = request.headers.get("authorization");
    if (!header)
        return null;
    const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
    return match ? match[1] : null;
}
