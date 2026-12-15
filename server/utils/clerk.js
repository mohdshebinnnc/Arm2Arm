const crypto = require("crypto");
const jwt = require("jsonwebtoken");

// The frontend signs users in with Clerk. To call protected API routes it sends
// its Clerk session token to POST /user/session, which is verified here using
// Clerk's public signing keys (JWKS). No Clerk secret is needed for this step.

// Clerk "issuer" = the instance's Frontend API URL. It is encoded inside the
// publishable key (pk_test_<base64("<host>$")>), so either env var works.
const getIssuer = () => {
    if (process.env.CLERK_ISSUER) return process.env.CLERK_ISSUER.replace(/\/$/, "");
    const pk = process.env.CLERK_PUBLISHABLE_KEY;
    if (!pk) return null;
    const host = Buffer.from(pk.split("_")[2] || "", "base64").toString("utf8").replace(/\$$/, "");
    return host ? `https://${host}` : null;
};

const JWKS_TTL_MS = 60 * 60 * 1000;
let jwksCache = { issuer: null, keys: [], fetchedAt: 0 };

const getSigningKey = async (issuer, kid) => {
    const stale = jwksCache.issuer !== issuer || Date.now() - jwksCache.fetchedAt > JWKS_TTL_MS;
    if (stale || !jwksCache.keys.some((k) => k.kid === kid)) {
        const res = await fetch(`${issuer}/.well-known/jwks.json`);
        if (!res.ok) throw new Error(`Could not fetch Clerk JWKS (${res.status})`);
        const { keys = [] } = await res.json();
        jwksCache = { issuer, keys, fetchedAt: Date.now() };
    }
    const jwk = jwksCache.keys.find((k) => k.kid === kid);
    if (!jwk) throw new Error("Unknown Clerk signing key");
    return crypto.createPublicKey({ key: jwk, format: "jwk" });
};

// Returns the verified token claims (claims.sub is the Clerk user id) or throws.
const verifyClerkToken = async (token) => {
    const issuer = getIssuer();
    if (!issuer) throw new Error("Clerk is not configured on the server (set CLERK_PUBLISHABLE_KEY)");

    const decoded = jwt.decode(token, { complete: true });
    if (!decoded?.header?.kid) throw new Error("Malformed Clerk token");

    const key = await getSigningKey(issuer, decoded.header.kid);
    const claims = jwt.verify(token, key, { algorithms: ["RS256"], issuer, clockTolerance: 5 });

    // Optional: only accept tokens minted for our own frontend origins.
    const allowed = (process.env.CLERK_AUTHORIZED_PARTIES || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (allowed.length && claims.azp && !allowed.includes(claims.azp)) {
        throw new Error("Token was issued for a different origin");
    }
    if (!claims.sub) throw new Error("Clerk token has no subject");
    return claims;
};

// Optional (needs CLERK_SECRET_KEY): look up a Clerk user's verified primary
// email so profiles created before Clerk linking existed can be linked safely.
const getVerifiedClerkEmail = async (clerkUserId) => {
    const secret = process.env.CLERK_SECRET_KEY;
    if (!secret) return null;
    const res = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(clerkUserId)}`, {
        headers: { Authorization: `Bearer ${secret}` },
    });
    if (!res.ok) return null;
    const user = await res.json();
    const primary = user.email_addresses?.find((e) => e.id === user.primary_email_address_id);
    return primary?.verification?.status === "verified" ? primary.email_address : null;
};

module.exports = { verifyClerkToken, getVerifiedClerkEmail };
