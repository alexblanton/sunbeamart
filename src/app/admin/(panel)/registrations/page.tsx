import { AdminShell } from "@/components/AdminShell";
import { refundAction } from "@/app/admin/actions";
import { getCamp, listCamps, listRegistrations, money } from "@/lib/store";

export default async function Registrations({ searchParams }: { searchParams: Promise<{ camp?: string; error?: string }> }) {
  const { camp: campId, error } = await searchParams;
  const regs = await listRegistrations(campId);
  const camp = campId ? await getCamp(campId) : undefined;
  const allCamps = await listCamps(true);
  const whereById = Object.fromEntries(allCamps.map((c) => [c.id, c.where]));
  return (
    <AdminShell current="/admin/registrations">
      <div className="admin-head">
        <div>
          <h1>Registrations</h1>
          <p className="muted">{camp ? `${camp.name} · ${camp.where} · ${camp.dates}` : "All camps"}</p>
        </div>
        <form className="filter-form">
          <label htmlFor="camp" className="sr-only">Choose camp</label>
          <select id="camp" name="camp" defaultValue={campId ?? ""}>
            <option value="">All camps</option>
            {allCamps.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.where}</option>)}
          </select>
          <button className="btn outline small" style={{ minHeight: 50 }}>Filter</button>
        </form>
      </div>
      {error === "refund" && <div className="notice" role="alert"><strong>Stripe could not refund that payment.</strong> Nothing was changed. Try again, or refund it in the Stripe dashboard.</div>}
      {regs.length === 0 ? (
        <div className="notice"><h3>No registrations yet.</h3><p className="muted">Register a camper on the public site and they'll show up here.</p></div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Campers</th><th>Parent</th><th>Notes</th><th>Texts</th><th>Total</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {regs.map((r) => (
                <tr key={r.id}>
                  <td className="lead-cell"><strong>{r.campers.map((c) => `${c.first} ${c.last} (${c.age})`).join(", ")}</strong><div className="small">{whereById[r.campId]}</div></td>
                  <td data-label="Parent"><div>{r.parentName}<div className="small">{r.parentEmail}</div></div></td>
                  <td data-label="Notes" className="muted"><div>{r.campers.map((c) => c.notes).filter(Boolean).join("; ") || "—"}{r.pickup ? <div className="small">Pickup: {r.pickup}</div> : null}</div></td>
                  <td data-label="Texts">{r.textOptIn ? "Opted in" : "No"}</td>
                  <td data-label="Total">{money(r.totalCents)}</td>
                  <td data-label="Status"><span className={`pill ${r.status === "paid" ? "ok" : ""}`}>{r.status === "paid" ? "Paid" : r.status[0].toUpperCase() + r.status.slice(1)}</span></td>
                  <td className="cell-actions">{r.status === "paid" && (
                      <form action={refundAction}><input type="hidden" name="id" value={r.id} /><button className="btn outline small">Refund</button></form>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="small">Refunds go back to the family's card through Stripe. Pending means a family is on the payment page (seats are held for 30 minutes).</p>
    </AdminShell>
  );
}
