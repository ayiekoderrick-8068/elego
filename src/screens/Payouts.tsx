import { useState } from "react";
import { Link } from "react-router-dom";
import { SAMPLE_PAYOUTS, kes, type SamplePayout } from "../demo/sample";
import { Dock, DRIVER_TABS, EmptyState, Header, HeroCard } from "../ui/components";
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
                <div key={p.id} className="txrow" role="group" aria-label={`${kes(p.amount)} payout, ${LABEL[p.status]}`}>
                  <span className="item__icon"><Icon name="wallet" size={20} /></span>
                  <span className="row__main"><span className="row__title">{kes(p.amount)}</span><span className="row__sub">{p.method} · {p.when}</span></span>
                  <span className={`chip chip--${p.status}`}>{LABEL[p.status]}</span>
                </div>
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
