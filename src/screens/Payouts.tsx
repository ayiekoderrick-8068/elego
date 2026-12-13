import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { SAMPLE_PAYOUTS, kes, type SamplePayout } from "../demo/sample";
import { Button, Dock, DRIVER_TABS, EmptyState, GlassCard, Header, HeroCard } from "../ui/components";
import { KeyValueCard } from "../ui/ride";
import { useToast } from "../ui/Toast";
import { Icon } from "../ui/Icon";

type Filter = "all" | SamplePayout["status"];
const LABEL: Record<SamplePayout["status"], string> = { paid: "Paid", pending: "Pending", failed: "Failed" };
const DAYS = ["This week", "Earlier"] as const;

/* Driver payout history. Sample payouts (DEMO); statuses come from a payouts service that doesn't exist yet. Route is driver-gated (UI only). */
export function PayoutHistory() {
  const [filter, setFilter] = useState<Filter>("all");
  const list = SAMPLE_PAYOUTS.filter((p) => filter === "all" || p.status === filter);
  const days = DAYS.filter((d) => list.some((p) => p.day === d));
  const sum = (s: SamplePayout["status"]) => SAMPLE_PAYOUTS.filter((p) => p.status === s).reduce((a, p) => a + p.amount, 0);
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Payout history" bell={false} />
        <div style={{ marginTop: 20 }}>
          <HeroCard label="Paid out" amount={kes(sum("paid"))} sub={`${kes(sum("pending"))} pending · sample data`} />
        </div>
        <div className="pills pills--4" style={{ marginTop: 24 }} role="group" aria-label="Filter payouts">
          {(["all", "paid", "pending", "failed"] as const).map((f) => (
            <button key={f} className="pill" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        {days.map((d) => (
          <section key={d} aria-label={d}>
            <h2 className="day">{d}</h2>
            <div className="stack" style={{ gap: 11 }}>
              {list.filter((p) => p.day === d).map((p) => (
                <Link key={p.id} to={`/payout-history/${p.id}`} className="txrow" aria-label={`${kes(p.amount)} payout, ${LABEL[p.status]}`}>
                  <span className="item__icon"><Icon name="wallet" size={20} /></span>
                  <span className="row__main"><span className="row__title">{kes(p.amount)}</span><span className="row__sub">{p.method} · {p.when}</span></span>
                  <span className={`chip chip--${p.status}`}>{LABEL[p.status]}</span>
                  <Icon name="chevron" size={18} />
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!days.length && <EmptyState title="No payouts" body="Nothing matches this filter yet." />}
        <p className="link-row" style={{ marginTop: 24 }}><Link to="/wallet/withdraw">Withdraw earnings</Link></p>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}

/* Driver payout detail. Sample data (DEMO). Nothing here confirms money moved: "Paid" is only shown for records a payouts service
   marked paid, and until that service exists every record is a labelled sample. Route is driver-gated (UI only). */
export function PayoutDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const p = SAMPLE_PAYOUTS.find((x) => x.id === id);
  if (!p) {
    return (
      <main className="screen">
        <Header title="Payout" bell={false} />
        <EmptyState title="Payout not found" body="We couldn't find that payout." />
        <Button style={{ marginTop: 16 }} onClick={() => nav("/payout-history", { replace: true })}>Back to payout history</Button>
      </main>
    );
  }
  const steps: { label: string; when?: string; state: "done" | "current" | "failed" | "todo" }[] = [
    { label: "Requested", when: p.requested, state: "done" },
    { label: "Processing", state: p.status === "pending" ? "current" : "done" },
    p.status === "failed" ? { label: "Failed", state: "failed" } : { label: "Paid", when: p.settled, state: p.status === "paid" ? "done" : "todo" },
  ];
  async function copyRef() {
    try { await navigator.clipboard.writeText(p!.ref); toast("Reference copied."); } catch { toast("Couldn't copy the reference."); }
  }
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Payout" bell={false} />
        <div className="stack" style={{ marginTop: 20, gap: 16 }}>
          <GlassCard className="">
            <div className="row">
              <div className="row__main">
                <p className="row__sub">Amount</p>
                <p className="screen__title" style={{ marginTop: 2 }}>{kes(p.amount)}</p>
              </div>
              <span className={`chip chip--${p.status}`}>{LABEL[p.status]}</span>
            </div>
            <p className="row__sub" style={{ marginTop: 10 }}>{p.method}</p>
          </GlassCard>
          <ol className="steps" aria-label="Payout progress">
            {steps.map((st) => (
              <li key={st.label} className={`steps__item steps__item--${st.state}`} aria-current={st.state === "current" ? "step" : undefined}>
                <span className="steps__dot" aria-hidden="true">{st.state === "done" ? <Icon name="check" size={14} /> : null}</span>
                <span className="row__main"><span className="row__title">{st.label}</span>{st.when && <span className="row__sub">{st.when}</span>}</span>
              </li>
            ))}
          </ol>
          {p.status === "pending" && <p className="note-text">Waiting for confirmation from the payout provider. This is only marked Paid once the provider confirms.</p>}
          {p.status === "failed" && <p className="field__error" role="alert" style={{ fontSize: 13 }}>{p.reason}</p>}
          <KeyValueCard rows={[["Reference", p.ref], ["Method", p.method], ["Requested", p.requested], ...(p.settled ? ([["Completed", p.settled]] as [string, string][]) : [])]} />
          <div className="stack" style={{ gap: 12 }}>
            <Button variant="secondary" onClick={copyRef}>Copy reference</Button>
            {p.status === "failed" && <Button onClick={() => nav("/wallet/withdraw")}>Try withdrawing again</Button>}
            <p className="link-row"><Link to="/help">Contact support about this payout</Link></p>
          </div>
          <p className="note-text">Sample payout — payout records aren't connected yet.</p>
        </div>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
