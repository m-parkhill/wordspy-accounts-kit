import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SignJWT, exportJWK, generateKeyPair, type CryptoKey } from "jose";
import { getBearerToken, InvalidAccountTokenError, verifyAccountToken } from "../src/server";
// The committed build must behave the same as the source.
import { verifyAccountToken as verifyFromDist } from "../dist/server.js";

const ISSUER = "https://accounts.wordspy.ca";
let privateKey: CryptoKey;
let otherKey: CryptoKey;
let server: Server;
let jwksUrl: string;

beforeAll(async () => {
  const pair = await generateKeyPair("ES256");
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair("ES256")).privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "ES256" };
  server = createServer((_req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ keys: [jwk] }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  jwksUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/.well-known/jwks.json`;
});

afterAll(() => {
  server.close();
});

function sign(claims: Record<string, unknown> = {}, opts: { key?: CryptoKey; aud?: string; iss?: string; exp?: string } = {}) {
  return new SignJWT({ id: "u1", displayName: "Ada", roles: ["user"], ...claims })
    .setProtectedHeader({ alg: "ES256", kid: "k1" })
    .setSubject("u1")
    .setIssuer(opts.iss ?? ISSUER)
    .setAudience(opts.aud ?? "wordspy")
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? "15m")
    .sign(opts.key ?? privateKey);
}

describe("verifyAccountToken", () => {
  it("verifies a valid token against the remote JWKS", async () => {
    const account = await verifyAccountToken(await sign(), { jwksUrl });
    expect(account).toMatchObject({ id: "u1", displayName: "Ada", roles: ["user"], isAdmin: false });
  });

  it("flags admins", async () => {
    expect((await verifyAccountToken(await sign({ roles: ["user", "admin"] }), { jwksUrl })).isAdmin).toBe(true);
  });

  type Case = { useOtherKey?: boolean; aud?: string; iss?: string; exp?: string };
  it.each<[string, Case]>([
    ["wrong key", { useOtherKey: true }],
    ["wrong audience", { aud: "someone-else" }],
    ["wrong issuer", { iss: "https://evil.example" }],
    ["expired", { exp: "-1m" }],
  ])("rejects %s", async (_label, { useOtherKey, ...opts }) => {
    const token = await sign({}, { ...opts, key: useOtherKey ? otherKey : undefined });
    await expect(verifyAccountToken(token, { jwksUrl })).rejects.toBeInstanceOf(InvalidAccountTokenError);
  });

  it("rejects garbage", async () => {
    await expect(verifyAccountToken("not.a.jwt", { jwksUrl })).rejects.toBeInstanceOf(InvalidAccountTokenError);
  });

  it("works from the committed dist build", async () => {
    expect((await verifyFromDist(await sign(), { jwksUrl })).id).toBe("u1");
  });
});

describe("getBearerToken", () => {
  it("parses Authorization headers", () => {
    expect(getBearerToken(new Request("http://x", { headers: { Authorization: "Bearer abc.def" } }))).toBe("abc.def");
    expect(getBearerToken(new Request("http://x"))).toBeNull();
    expect(getBearerToken(new Request("http://x", { headers: { Authorization: "Basic xyz" } }))).toBeNull();
  });
});
