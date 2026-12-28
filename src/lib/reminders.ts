import { emailEnabled, fill, notifyOwner, sendEmail } from "./email";
import { db, getCamp, getRegistration, sweepHolds, type Camp, type Registration } from "./store";

export type Template = { key: string; subject: string; body: string; enabled: boolean; offsetHours: number | null };

export async function listTemplates(): Promise<Template[]> {
  const { results } = await (await db()).prepare("SELECT * FROM email_templates ORDER BY CASE key WHEN 'confirmation' THEN 0 WHEN 'what_to_bring' THEN 1 WHEN 'day_before' THEN 2 ELSE 3 END").all<Record<string, string | number | null>>();
  return results.map((r) => ({ key: String(r.key), subject: String(r.subject), body: String(r.body), enabled: r.enabled === 1, offsetHours: r.send_offset_hours == null ? null : Number(r.send_offset_hours) }));
}

export async function saveTemplate(key: string, subject: string, body: string, enabled: boolean) {
  await (await db()).prepare("UPDATE email_templates SET subject = ?, body = ?, enabled = ? WHERE key = ?").bind(subject, body, enabled ? 1 : 0, key).run();
}

const vars = (camp: Camp, reg: Registration): Record<string, string> => ({
  parent: reg.parentName.split(" ")[0] || reg.parentName,
  campers: reg.campers.map((c) => c.first).join(" and "),
  camp: camp.name,
  dates: camp.dates,
  time: camp.time.startsWith("[") ? "" : `· ${camp.time}`,
  where: camp.where,
});

/** Sends one template to one family, once. The email_log row is claimed first so a retry can never double-send. */
async function sendOnce(templateKey: string, reg: Registration, camp: Camp): Promise<boolean> {
  const d = await db();
  const t = (await listTemplates()).find((x) => x.key === templateKey);
  if (!t || !t.enabled || !emailEnabled()) return false;
  const logId = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  const claim = await d.prepare("INSERT OR IGNORE INTO email_log (id, registration_id, template_key) VALUES (?, ?, ?)").bind(logId, reg.id, templateKey).run();
  if ((claim.meta.changes ?? 0) === 0) return false;
  try {
    const v = vars(camp, reg);
    const providerId = await sendEmail(reg.parentEmail, fill(t.subject, v), fill(t.body, v));
    await d.prepare("UPDATE email_log SET provider_id = ? WHERE id = ?").bind(providerId, logId).run();
    return true;
  } catch (e) {
    await d.prepare("DELETE FROM email_log WHERE id = ?").bind(logId).run(); // let the next hourly run retry
    console.error(`email ${templateKey} to registration ${reg.id} failed`, e);
    return false;
  }
}

/** After a successful payment: confirmation to the family, heads-up to the owner. */
export async function afterPayment(registrationId: string) {
  const reg = await getRegistration(registrationId);
  const camp = reg && (await getCamp(reg.campId));
  if (!reg || !camp) return;
  await sendOnce("confirmation", reg, camp);
  await notifyOwner(
    `New registration: ${camp.name} (${reg.campers.length} camper${reg.campers.length > 1 ? "s" : ""})`,
    `${reg.parentName} <${reg.parentEmail}> registered ${reg.campers.map((c) => `${c.first} ${c.last}`).join(", ")} for ${camp.name} (${camp.where}, ${camp.dates}).\nTotal paid: $${(reg.totalCents / 100).toFixed(2)}.`,
  );
}

const DAY_MS = 86_400_000;
// Camp days start around 9:30 am Central, so measure from 14:00 UTC on the date.
const at = (date: string) => Date.parse(`${date}T14:00:00Z`);

/** Runs every hour: frees expired seat holds and sends the scheduled before/after-camp emails. */
export async function runHourly(now = Date.now()) {
  await sweepHolds();
  if (!emailEnabled()) return { sent: 0 };
  const d = await db();
  const templates = (await listTemplates()).filter((t) => t.enabled && t.offsetHours != null);
  const { results: events } = await d.prepare("SELECT id FROM events WHERE published = 1 AND start_date IS NOT NULL").all<{ id: string }>();
  let sent = 0;
  for (const { id } of events) {
    const camp = await getCamp(id);
    if (!camp?.startDate) continue;
    const due = templates.filter((t) => {
      const base = t.offsetHours! < 0 ? at(camp.startDate) : at(camp.endDate || camp.startDate);
      const when = base + t.offsetHours! * 3600_000;
      return now >= when && now < when + 3 * DAY_MS; // don't send stale emails after an outage
    });
    if (!due.length) continue;
    const regs = (await (await import("./store")).listRegistrations(id)).filter((r) => r.status === "paid");
    for (const reg of regs) for (const t of due) if (await sendOnce(t.key, reg, camp)) sent++;
  }
  return { sent };
}
