"use server";

import { headers } from "next/headers";
import { paymentMode, setting } from "@/lib/config";
import { notifyOwner } from "@/lib/email";
import { createCheckoutSession } from "@/lib/stripe";
import { addInquiry, addPendingRegistration, addRegistration, cancelPending, getCamp, priceFor, recentHolds, recentInquiries, setCheckoutSession, spotsLeft } from "@/lib/store";

export type FormState = { ok: boolean; error?: string; message?: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// Spam guard shared by both forms: bots fill the hidden "website" box (we pretend it worked), and
// one address or the whole site can only send so many requests per hour.
async function spamCheck(f: FormData, email: string): Promise<FormState | null> {
  if (str(f, "website")) return { ok: true };
  const n = await recentInquiries(email);
  if (n.mine >= 3 || n.all >= 30) return { ok: false, error: "We've received a lot of messages from you. Please try again in an hour." };
  return null;
}

export async function submitContact(_: FormState, f: FormData): Promise<FormState> {
  const name = str(f, "name");
  const email = str(f, "email");
  const message = str(f, "message");
  if (!name || !emailOk(email) || !message) return { ok: false, error: "Please add your name, a valid email and a message." };
  if (message.length > 4000) return { ok: false, error: "Please keep your message under 4,000 characters." };
  const blocked = await spamCheck(f, email);
  if (blocked) return blocked;
  await notifyOwner(`New message from ${name}`, `${name} <${email}>\n\n${str(f, "topic")}\n${message}`);
  await addInquiry({ kind: "Message", from: `${name} <${email}>`, email, summary: `${str(f, "topic")}: ${message}` });
  return { ok: true };
}

export async function submitParty(_: FormState, f: FormData): Promise<FormState> {
  const name = str(f, "name");
  const email = str(f, "email");
  if (!name || !emailOk(email)) return { ok: false, error: "Please add your name and a valid email." };
  const blocked = await spamCheck(f, email);
  if (blocked) return blocked;
  const bits = [str(f, "type"), str(f, "date") && `on ${str(f, "date")}`, str(f, "guests") && `${str(f, "guests")} guests`, str(f, "ages") && `ages ${str(f, "ages")}`, str(f, "notes")]
    .filter(Boolean)
    .join(" · ");
  await notifyOwner(`New party request from ${name}`, `${name} <${email}>\n\n${bits}`);
  await addInquiry({ kind: "Party request", from: `${name} <${email}>`, email, summary: bits });
  return { ok: true };
}

export type RegistrationInput = {
  campId: string;
  campers: { first: string; last: string; age: string; notes: string }[];
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  emergencyName: string;
  emergencyPhone: string;
  pickup: string;
  textOptIn: boolean;
  waiverSigned: boolean;
  photoConsent: string;
};

export type RegistrationResult = { ok: true; id: string; totalCents: number; checkoutUrl?: string } | { ok: false; error: string };

// Creates the registration and holds the seats. With Stripe set up the family is sent to Stripe Checkout to pay
// (the webhook marks it paid); in local dev and branch previews it records a demo order with no card.
export async function completeRegistration(input: RegistrationInput): Promise<RegistrationResult> {
  const mode = paymentMode();
  if (mode === "closed") return { ok: false, error: "Online registration isn't open yet. Please contact us and we'll save you a spot." };
  const camp = await getCamp(input.campId);
  if (!camp || !camp.published) return { ok: false, error: "That camp is no longer available." };
  const campers = input.campers.filter((c) => c.first.trim() && c.last.trim()).slice(0, 8);
  if (campers.length === 0) return { ok: false, error: "Add at least one camper." };
  if (!emailOk(input.parentEmail.trim()) || !input.parentName.trim()) return { ok: false, error: "Add a parent name and a valid email." };
  if (!input.waiverSigned) return { ok: false, error: "Please agree to the waiver to continue." };
  if ((await recentHolds(input.parentEmail.trim())) >= 4) return { ok: false, error: "You have several checkouts open. Please finish one, or try again in a few minutes." };
  const left = await spotsLeft(camp);
  if (campers.length > left) return { ok: false, error: `Only ${left} spot(s) left in this camp.` };

  const data = {
    campId: camp.id,
    campers,
    parentName: input.parentName.trim(),
    parentEmail: input.parentEmail.trim(),
    parentPhone: input.parentPhone.trim(),
    emergencyName: input.emergencyName.trim(),
    emergencyPhone: input.emergencyPhone.trim(),
    pickup: input.pickup.trim(),
    textOptIn: input.textOptIn,
    waiverSigned: true,
    photoConsent: input.photoConsent,
    totalCents: priceFor(camp, campers.length),
  };

  if (mode === "demo") {
    const reg = await addRegistration(data);
    return { ok: true, id: reg.id, totalCents: reg.totalCents };
  }

  const reg = await addPendingRegistration(data);
  try {
    const origin = setting("SITE_URL") || `https://${(await headers()).get("host")}`;
    const session = await createCheckoutSession({
      registrationId: reg.id,
      title: `${camp.name} · ${camp.where}`,
      description: `${campers.map((c) => `${c.first} ${c.last}`).join(", ")} · ${camp.dates}`,
      totalCents: reg.totalCents,
      email: reg.parentEmail,
      successUrl: `${origin}/register/success?r=${reg.id}`,
      cancelUrl: `${origin}/register?camp=${camp.id}`,
    });
    await setCheckoutSession(reg.id, session.id);
    return { ok: true, id: reg.id, totalCents: reg.totalCents, checkoutUrl: session.url };
  } catch (e) {
    console.error("stripe checkout failed", e);
    await cancelPending(reg.id);
    return { ok: false, error: "We couldn't start the payment page. Please try again in a moment." };
  }
}
