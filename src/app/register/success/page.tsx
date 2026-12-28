import Link from "next/link";
import { Page } from "@/components/SiteChrome";
import { getCamp, getRegistration, money } from "@/lib/store";

export const metadata = { title: "You're registered" };
export const dynamic = "force-dynamic";

export default async function Success({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const reg = r ? await getRegistration(r) : undefined;
  const camp = reg ? await getCamp(reg.campId) : undefined;
  const paid = reg?.status === "paid";
  return (
    <Page current="/camps">
      <div className="wrap" style={{ paddingTop: 12, paddingBottom: 72 }}>
        <section className="panel">
          <div className="done-state">
            <img src="/images/logo.jpg" alt="" width={120} height={120} style={{ mixBlendMode: "multiply" }} />
            {paid && camp ? (
              <>
                <h1>You're registered!</h1>
                <p className="muted" style={{ maxWidth: 480 }}>
                  {reg.campers.map((c) => c.first).join(" and ")} {reg.campers.length > 1 ? "are" : "is"} in for {camp.name} ({camp.dates}, {camp.where}). We received {money(reg.totalCents)}. A confirmation is on its way to {reg.parentEmail}.
                </p>
              </>
            ) : (
              <>
                <h1>Thank you, we're finishing up.</h1>
                <p className="muted" style={{ maxWidth: 480 }}>
                  Your payment is still being confirmed. This usually takes a few seconds. Refresh this page, and if it still doesn't show as registered in a few minutes, contact us.
                </p>
              </>
            )}
            <Link href="/camps" className="btn outline block-sm">Browse more camps</Link>
          </div>
        </section>
      </div>
    </Page>
  );
}
