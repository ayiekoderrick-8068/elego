import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { SAMPLE_DRIVER_TRIPS, kes, type SampleDriverTrip } from "../demo/sample";
import { Button, Dock, DRIVER_TABS, EmptyState, GlassCard, Header, HeroCard } from "../ui/components";
import { KeyValueCard } from "../ui/ride";
import { Icon } from "../ui/Icon";
import { useDriverService } from "../driver/service";
import { DriverTripDetailLive, DriverTripsLive } from "./TripsLive";

type Status = "all" | SampleDriverTrip["status"];
type Period = "any" | "1" | "7";
const STATUSES: Status[] = ["all", "completed", "cancelled"];
const PERIODS: [Period, string][] = [["any", "Any time"], ["1", "Today"], ["7", "Last 7 days"]];
const DAYS = ["Today", "Yesterday", "Earlier"] as const;

/* Driver trip history. Sample trips (DEMO): no trips service exists. Filters live in the URL and are validated. Route is driver-gated (UI only). */
export function DriverTrips() {
  return useDriverService().history ? <DriverTripsLive /> : <SampleDriverTrips />;
}
function SampleDriverTrips() {
  const [params, setParams] = useSearchParams();
  const rawS = params.get("status"), rawP = params.get("period");
  const status: Status = STATUSES.includes(rawS as Status) ? (rawS as Status) : "all";
  const period: Period = PERIODS.some(([v]) => v === rawP) ? (rawP as Period) : "any";
  const set = (next: { status?: Status; period?: Period }) => {
    const s = next.status ?? status, p = next.period ?? period, q = new URLSearchParams();
    if (s !== "all") q.set("status", s);
    if (p !== "any") q.set("period", p);
    setParams(q, { replace: true });
  };
  const list = SAMPLE_DRIVER_TRIPS.filter((t) => (status === "all" || t.status === status) && (period === "any" || t.daysAgo < Number(period)));
  const done = list.filter((t) => t.status === "completed");
  const earned = done.reduce((a, t) => a + t.earned, 0);
  const days = DAYS.filter((d) => list.some((t) => t.day === d));
  const filtered = status !== "all" || period !== "any";
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Trip history" back={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your trips</h1>
        <p className="screen__sub">Rides you've driven. <span>Sample data — trip history isn't connected yet.</span></p>
        <div style={{ marginTop: 20 }}>
          <HeroCard flat label={filtered ? "Earned in this view" : "Earned"} amount={kes(earned)} sub={`${done.length} completed ${done.length === 1 ? "trip" : "trips"} · sample data`} />
        </div>
        <div className="pills" style={{ marginTop: 20 }} role="group" aria-label="Filter by status">
          {STATUSES.map((f) => <button key={f} className="pill" aria-pressed={status === f} onClick={() => set({ status: f })}>{f[0].toUpperCase() + f.slice(1)}</button>)}
        </div>
        <div className="pills" style={{ marginTop: 10 }} role="group" aria-label="Filter by period">
          {PERIODS.map(([v, l]) => <button key={v} className="pill" aria-pressed={period === v} onClick={() => set({ period: v })}>{l}</button>)}
        </div>
        <div className="row" style={{ marginTop: 18, minHeight: 28 }}>
          <p className="row__sub" role="status" aria-live="polite" style={{ margin: 0 }}>{list.length} {list.length === 1 ? "trip" : "trips"}</p>
          <span className="grow" />
          {filtered && <button className="linkish linkish--sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
        </div>
        {days.map((d) => (
          <section key={d} aria-label={d}>
            <h2 className="day">{d}</h2>
            <div className="stack" style={{ gap: 11 }}>
              {list.filter((t) => t.day === d).map((t) => (
                <Link key={t.id} to={`/driver/trips/${t.id}`} className="txrow trip" aria-label={`${t.pickup} to ${t.dropoff}, ${t.status}`}>
                  <span className="item__icon"><Icon name="car" size={20} /></span>
                  <span className="row__main">
                    <span className="row__title">{t.pickup} → {t.dropoff}</span>
                    <span className="row__sub">{t.when} · {t.rider}{t.status === "completed" ? ` · ${t.km} km` : ""}</span>
                  </span>
                  {t.status === "completed" ? <span className="txrow__amt">{kes(t.earned)}</span> : <span className="chip chip--muted">Cancelled</span>}
                  <Icon name="chevron" size={18} />
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!days.length && (
          <>
            <EmptyState title="No trips match" body="Try changing or clearing your filters." />
            {filtered && <Button variant="secondary" style={{ marginTop: 12 }} onClick={() => setParams({}, { replace: true })}>Clear filters</Button>}
          </>
        )}
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}

/* Driver trip detail. Sample trip (DEMO): no trips service exists. Shows only a rider's first name. Route is driver-gated (UI only). */
export function DriverTripDetail() {
  return useDriverService().history ? <DriverTripDetailLive /> : <SampleDriverTripDetail />;
}
function SampleDriverTripDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const t = SAMPLE_DRIVER_TRIPS.find((x) => x.id === id);
  if (!t) {
    return (
      <main className="screen">
        <Header title="Trip" bell={false} />
        <EmptyState title="Trip not found" body="We couldn't find that trip." />
        <Button style={{ marginTop: 16 }} onClick={() => nav("/driver/trips", { replace: true })}>Back to trip history</Button>
      </main>
    );
  }
  const done = t.status === "completed";
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Trip" bell={false} />
        <div className="stack" style={{ marginTop: 20, gap: 16 }}>
          <GlassCard className="">
            <div className="row">
              <div className="row__main">
                <p className="row__sub">{done ? "You earned" : "Earnings"}</p>
                <p className="screen__title" style={{ marginTop: 2 }}>{done ? kes(t.earned) : "None"}</p>
              </div>
              <span className={`chip ${done ? "chip--paid" : "chip--muted"}`}>{done ? "Completed" : "Cancelled"}</span>
            </div>
            <p className="row__sub" style={{ marginTop: 10 }}>{t.when}</p>
          </GlassCard>
          <KeyValueCard rows={[
            ["Pickup", t.pickup],
            ["Drop-off", t.dropoff],
            ["Rider", t.rider],
            ...(done ? ([["Distance", `${t.km} km`], ["Trip time", `${t.minutes} min`]] as [string, string][]) : []),
            ["Reference", t.id.toUpperCase().replace("DT-", "SAMPLE-DT-")],
          ]} />
          {!done && <p className="note-text">This trip was cancelled, so there are no earnings or distance to show.</p>}
          <p className="note-text">Riders are shown by first name only. Fees, tips and a route map aren't available yet, and this is a sample trip — trip records aren't connected.</p>
          <p className="link-row"><Link to="/help">Contact support about this trip</Link></p>
        </div>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
