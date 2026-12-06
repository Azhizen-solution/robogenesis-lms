const enc = new TextEncoder();
const dec = new TextDecoder();
function toB64Url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64Url(str) {
  const pad = str.length % 4 ? "=".repeat(4 - str.length % 4) : "";
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function hmacKey(secret) {
  return await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}
async function signJwt(payload, secret, expiresInSec = 7 * 86400) {
  const header = toB64Url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const exp = Math.floor(Date.now() / 1e3) + expiresInSec;
  const body = toB64Url(enc.encode(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1e3), exp })));
  const data = `${header}.${body}`;
  const key = await hmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return `${data}.${toB64Url(sig)}`;
}
async function verifyJwt(token, secret) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const [header, body, sig] = parts;
  const key = await hmacKey(secret);
  const ok = await crypto.subtle.verify("HMAC", key, fromB64Url(sig), enc.encode(`${header}.${body}`));
  if (!ok) throw new Error("Invalid signature");
  const payload = JSON.parse(dec.decode(fromB64Url(body)));
  if (payload.exp && Date.now() / 1e3 > payload.exp) throw new Error("Token expired");
  return payload;
}
export {
  signJwt,
  verifyJwt
};
