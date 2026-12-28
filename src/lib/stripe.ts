import { setting } from "./config";

const API = "https://api.stripe.com/v1";

async function call<T>(path: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${setting("STRIPE_SECRET_KEY")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
  const json = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(json.error?.message ?? `Stripe error ${res.status}`);
  return json;
}

export async function createCheckoutSession(o: {
  registrationId: string;
  title: string;
  description: string;
  totalCents: number;
  email: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  return call("/checkout/sessions", {
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(o.totalCents),
    "line_items[0][price_data][product_data][name]": o.title,
    "line_items[0][price_data][product_data][description]": o.description.slice(0, 500),
    customer_email: o.email,
    client_reference_id: o.registrationId,
    "metadata[registration_id]": o.registrationId,
    "payment_intent_data[metadata][registration_id]": o.registrationId,
    // Stripe's minimum is 30 minutes; the seat hold in the database lasts a minute longer.
    expires_at: String(Math.floor(Date.now() / 1000) + 30 * 60 + 15),
    success_url: o.successUrl,
    cancel_url: o.cancelUrl,
  });
}

export const refundPayment = (paymentIntent: string) => call<{ id: string }>("/refunds", { payment_intent: paymentIntent });

export { verifyWebhook } from "./stripe-signature";
