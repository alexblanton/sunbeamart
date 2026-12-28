import { setting } from "@/lib/config";
import { afterPayment } from "@/lib/reminders";
import { claimStripeEvent, expireSession, markPaid } from "@/lib/store";
import { verifyWebhook } from "@/lib/stripe";

// Stripe calls this after a family pays (or abandons) checkout. Set the endpoint to
// https://<site>/api/stripe/webhook with events checkout.session.completed and checkout.session.expired.
export async function POST(req: Request) {
  const body = await req.text();
  if (!(await verifyWebhook(body, req.headers.get("stripe-signature"), setting("STRIPE_WEBHOOK_SECRET")))) {
    return new Response("bad signature", { status: 400 });
  }
  const event = JSON.parse(body) as { id: string; type: string; data: { object: { client_reference_id?: string; metadata?: { registration_id?: string }; payment_status?: string; payment_intent?: string } } };
  const obj = event.data.object;
  const regId = obj.metadata?.registration_id ?? obj.client_reference_id;
  // Handling is idempotent (markPaid only reports true the first time, so the confirmation goes out once),
  // so a failure part-way is safe to retry; the event is recorded only after it was handled.
  if (regId && (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") && obj.payment_status === "paid") {
    if (await markPaid(regId, obj.payment_intent ?? null)) await afterPayment(regId);
  } else if (regId && event.type === "checkout.session.expired") {
    await expireSession(regId);
  }
  await claimStripeEvent(event.id, event.type);
  return new Response("ok");
}
