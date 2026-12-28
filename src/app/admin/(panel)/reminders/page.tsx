import { AdminShell } from "@/components/AdminShell";
import { saveTemplateAction } from "@/app/admin/actions";
import { setting } from "@/lib/config";
import { emailEnabled } from "@/lib/email";
import { listTemplates } from "@/lib/reminders";

export const dynamic = "force-dynamic";

const names: Record<string, string> = {
  confirmation: "Registration confirmation",
  what_to_bring: "What to bring",
  day_before: "Day-before reminder",
  thank_you: "Thank you & next camp",
};
const whenText = (h: number | null) =>
  h == null ? "Right after payment" : h < 0 ? `${Math.round(-h / 24)} day${-h / 24 === 1 ? "" : "s"} before camp starts` : `${Math.round(h / 24)} day after camp ends`;

export default async function Reminders() {
  const templates = await listTemplates();
  const live = emailEnabled();
  return (
    <AdminShell current="/admin/reminders">
      <div>
        <h1>Reminders &amp; messages</h1>
        <p className="muted">These go out automatically to every paid family. Edit the wording or switch one off. You can use {"{{parent}}"}, {"{{campers}}"}, {"{{camp}}"}, {"{{dates}}"}, {"{{time}}"} and {"{{where}}"}.</p>
      </div>
      {!live && <div className="notice" role="status"><strong>Email sending isn't connected yet.</strong> Emails will start once the Resend key and sender address are added. Nothing is lost: confirmations are sent for new registrations only after that.</div>}
      {live && !setting("OWNER_EMAIL") && <div className="notice small">Add an OWNER_EMAIL setting to also get an email for each new registration and message.</div>}
      <p className="small">Scheduled emails need each camp's first and last day filled in on its edit page.</p>
      {templates.map((t) => (
        <form key={t.key} action={saveTemplateAction} className="form notice" style={{ maxWidth: 900 }}>
          <input type="hidden" name="key" value={t.key} />
          <div className="field full">
            <strong>{names[t.key] ?? t.key}</strong>
            <span className="small">{whenText(t.offsetHours)}</span>
          </div>
          <div className="field full"><label htmlFor={`s-${t.key}`}>Subject</label><input id={`s-${t.key}`} name="subject" defaultValue={t.subject} required /></div>
          <div className="field full"><label htmlFor={`b-${t.key}`}>Message</label><textarea id={`b-${t.key}`} name="body" rows={8} defaultValue={t.body} required /></div>
          <div className="field full edit-foot">
            <label className="check" style={{ alignItems: "center" }}><input type="checkbox" name="enabled" defaultChecked={t.enabled} /> Send this email</label>
            <div className="buttons"><button className="btn small">Save</button></div>
          </div>
        </form>
      ))}
    </AdminShell>
  );
}
