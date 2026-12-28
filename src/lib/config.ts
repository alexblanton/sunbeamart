// Worker settings (vars and secrets). Read at request time, never at import time.
export const setting = (k: string) => (process.env[k] ?? "").trim();

/**
 * How checkout behaves:
 *  "stripe" - STRIPE_SECRET_KEY is set: real Stripe Checkout (test keys while testing).
 *  "demo"   - local dev or branch previews (DEMO_ADMIN=1): records a fake "paid" order, no card.
 *  "closed" - production with no Stripe key: registration is switched off so nobody gets a free seat.
 */
export type PaymentMode = "stripe" | "demo" | "closed";
export function paymentMode(): PaymentMode {
  if (setting("STRIPE_SECRET_KEY")) return "stripe";
  if (process.env.NODE_ENV !== "production" || setting("DEMO_ADMIN") === "1") return "demo";
  return "closed";
}
