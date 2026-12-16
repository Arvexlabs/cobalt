import { nanoid } from "nanoid";
import { createHmac } from "crypto";

import { env } from "../config.js";

const toBase64URL = (b) => Buffer.from(b).toString("base64url");
const fromBase64URL = (b) => Buffer.from(b, "base64url").toString();

const makeHmac = (data) => {
    return createHmac("sha256", env.jwtSecret)
            .update(data)
            .digest("base64url");
}

const sign = (header, payload) =>
        makeHmac(`${header}.${payload}`);

const getIPHash = (ip) =>
        makeHmac(ip).slice(0, 8);

const generate = (ip) => {
    const exp = Math.floor(new Date().getTime() / 1000) + env.jwtLifetime;

    const header = toBase64URL(JSON.stringify({
        alg: "HS256",
        typ: "JWT"
    }));

    const payload = toBase64URL(JSON.stringify({
        jti: nanoid(8),
        sub: getIPHash(ip),
        exp,
    }));

    const signature = sign(header, payload);

    return {
        token: `${header}.${payload}.${signature}`,
        exp: env.jwtLifetime - 2,
    };
}

// Returns only a reason code. Never logs or exposes the token, IP, or secret.
const diagnose = (token, ip) => {
    try {
        if (typeof token !== "string") return "malformed";
        const parts = token.split(".");
        if (parts.length !== 3 || parts.some(part => !part)) return "malformed";

        const [header, payload, signature] = parts;
        const expectedSignature = sign(header, payload);
        if (expectedSignature !== signature) return "signature_mismatch";

        const data = JSON.parse(fromBase64URL(payload));
        if (!data || typeof data.sub !== "string" || !Number.isFinite(data.exp)) {
            return "invalid_payload";
        }
        if (getIPHash(ip) !== data.sub) return "ip_mismatch";
        if (Math.floor(Date.now() / 1000) > data.exp) return "expired";

        return "valid";
    } catch {
        return "malformed";
    }
};

const verify = (token, ip) => diagnose(token, ip) === "valid";

export default {
    generate,
    verify,
    diagnose,
}
