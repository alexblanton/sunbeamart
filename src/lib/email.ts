import { setting } from "./config";

export const emailEnabled = () => !!setting("RESEND_API_KEY") && !!setting("EMAIL_FROM");

/** Sends one email through Resend. Returns the provider id, or null when email isn't set up. Throws if Resend refuses. */
export async function sendEmail(to: string, subject: string, text: string): Promise<string | null> {
  if (!emailEnabled()) return null;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${setting("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: setting("EMAIL_FROM"), to: [to], subject, text, reply_to: setting("EMAIL_REPLY_TO") || undefined }),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) throw new Error(json.message ?? `Resend error ${res.status}`);
  return json.id ?? "sent";
}

/** Tells the owner something happened (new registration, new message). Never throws. */
export async function notifyOwner(subject: string, text: string) {
  const to = setting("OWNER_EMAIL");
  if (!to) return;
  try {
    await sendEmail(to, subject, text);
  } catch (e) {
    console.error("owner notification failed", e);
  }
}

export const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
