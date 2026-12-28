import { verifyWebhook } from "../src/lib/stripe-signature.ts";
const secret = "whsec_test";
const body = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });
const now = 1_800_000_000;
const sign = async (t: number, b: string, s = secret) => {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(`${t}.${b}`)))].map((x) => x.toString(16).padStart(2, "0")).join("");
};
const cases: [string, Promise<boolean>, boolean][] = [
  ["valid", (async () => verifyWebhook(body, `t=${now},v1=${await sign(now, body)}`, secret, now))(), true],
  ["valid with extra v1", (async () => verifyWebhook(body, `t=${now},v1=deadbeef,v1=${await sign(now, body)}`, secret, now))(), true],
  ["tampered body", (async () => verifyWebhook(body + " ", `t=${now},v1=${await sign(now, body)}`, secret, now))(), false],
  ["wrong secret", (async () => verifyWebhook(body, `t=${now},v1=${await sign(now, body, "other")}`, secret, now))(), false],
  ["too old", (async () => verifyWebhook(body, `t=${now - 400},v1=${await sign(now - 400, body)}`, secret, now))(), false],
  ["missing header", verifyWebhook(body, null, secret, now), false],
  ["no secret configured", (async () => verifyWebhook(body, `t=${now},v1=${await sign(now, body, "x")}`, "", now))(), false],
];
let fail = 0;
for (const [n, p, want] of cases) { const got = await p; if (got !== want) fail++; console.log(`${got === want ? "PASS" : "FAIL"} ${n}`); }
process.exit(fail ? 1 : 0);
