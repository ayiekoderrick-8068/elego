import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { SampleTrip } from "../demo/sample";
import { useDriverService } from "../driver/service";
import { dayBucket, daysAgo, whenLabel } from "../lib/tripTime";
import { useRides, type HistoryResult, type TripRecord } from "../rides/service";
import { Button, Chip, Dock, DRIVER_TABS, EmptyState, ErrorState, GlassCard, Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { KeyValueCard } from "../ui/ride";
import { useToast } from "../ui/Toast";

/* Trip history backed by a connected service. Everything shown is what the server recorded:
   no sample fare, distance, duration, vehicle or reference number is mixed in. */

export const PAY_NAME: Record<string, string> = { mpesa: "M-Pesa", wallet: "Wallet", card: "Card", cash: "Cash" };
export const payName = (p: string) => PAY_NAME[p] ?? p;

type Load = { kind: "loading" } | { kind: "ok"; trips: TripRecord[] } | { kind: "error"; message: string };

/** Load history once from a service function. */
export function useTrips(fetcher: (() => Promise<HistoryResult>) | undefined): Load {
  const [state, setState] = useState<Load>({ kind: "loading" });
  useEffect(() => {
    if (!fetcher) return;
    let alive = true;
    void fetcher().then((r) => { if (alive) setState(r.status === "ok" ? { kind: "ok", trips: r.trips } : { kind: "error", message: r.message }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

/** Map a recorded trip onto the shape the passenger Activity filters already understand. No fare is invented (fare = 0 and never shown when live). */
export function toSampleTrip(t: TripRecord, now = Date.now()): SampleTrip {
  return {
    id: t.id, daysAgo: daysAgo(t.finishedAt, now), day: dayBucket(t.finishedAt, now), when: whenLabel(t.finishedAt, now),
    pickup: t.pickup, dropoff: t.destination, status: t.status, fare: 0, payment: t.status === "completed" ? payName(t.payment) : "—",
    km: 0, minutes: 0, driver: t.driverName ?? "—", vehicle: "—",
  };
}

/** Passenger receipt for a recorded trip (`/receipt/:id`), or the latest finished trip (`/receipt`). */
export function LiveReceipt() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const rides = useRides();
  const state = useTrips(rides.history);
  const t = state.kind === "ok" ? (id ? state.trips.find((x) => x.id === id) : state.trips[0]) : undefined;
  const done = t?.status === "completed";
  const text = t ? `Elego trip receipt\n${t.pickup} → ${t.destination}\n${whenLabel(t.finishedAt)}\n${payName(t.payment)}` : "";
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "Elego receipt", text });
      else { await navigator.clipboard.writeText(text); toast("Receipt copied."); }
    } catch { /* cancelled or unavailable */ }
  }
  return (
    <main className="screen">
      <Header title="Receipt" bell={false} />
      {state.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 24 }}>Loading receipt…</p>}
      {state.kind === "error" && <div style={{ marginTop: 24 }}><ErrorState title="Couldn't load the receipt" body={state.message} /></div>}
      {state.kind === "ok" && !t && (
        <>
          <EmptyState title="Receipt not found" body="We couldn't find that trip." />
          <Button style={{ marginTop: 16 }} onClick={() => nav("/activity", { replace: true })}>Back to activity</Button>
        </>
      )}
      {t && (
        <div className="stack" style={{ marginTop: 20, gap: 16 }}>
          <GlassCard className="">
            <div className="row">
              <div className="row__main">
                <p className="row__sub">Total fare</p>
                <p className="screen__title" style={{ marginTop: 2 }}>{done ? "Not set yet" : "No charge"}</p>
              </div>
              <Chip>{done ? "Completed" : "Cancelled"}</Chip>
            </div>
            <p className="row__sub" style={{ marginTop: 10 }}>{whenLabel(t.finishedAt)}</p>
          </GlassCard>
          <KeyValueCard rows={[["Pickup", t.pickup], ["Drop-off", t.destination], ...(done ? ([["Driver", t.driverName ?? "—"], ["Payment method", payName(t.payment)]] as [string, string][]) : [])]} />
          <p className="note-text">Recorded by Elego. Fares and payments aren't connected yet, so nothing was charged. An official invoice isn't available.</p>
        </div>
      )}
      <div className="grow" />
      {t && done && <div className="stack" style={{ gap: 12, padding: "20px 0 8px" }}><Button onClick={share}>Share receipt</Button></div>}
      <p className="link-row link-row--end"><Link to="/activity">Back to activity</Link></p>
    </main>
  );
}

/* ---------------- Driver ---------------- */
type DStatus = "all" | "completed" | "cancelled";
type DPeriod = "any" | "1" | "7";
const D_STATUSES: DStatus[] = ["all", "completed", "cancelled"];
const D_PERIODS: [DPeriod, string][] = [["any", "Any time"], ["1", "Today"], ["7", "Last 7 days"]];
const DAYS = ["Today", "Yesterday", "Earlier"] as const;

export function DriverTripsLive() {
  const svc = useDriverService();
  const state = useTrips(svc.history);
  const [params, setParams] = useSearchParams();
  const rawS = params.get("status"), rawP = params.get("period");
  const status: DStatus = D_STATUSES.includes(rawS as DStatus) ? (rawS as DStatus) : "all";
  const period: DPeriod = D_PERIODS.some(([v]) => v === rawP) ? (rawP as DPeriod) : "any";
  const set = (next: { status?: DStatus; period?: DPeriod }) => {
    const s = next.status ?? status, p = next.period ?? period, q = new URLSearchParams();
    if (s !== "all") q.set("status", s);
    if (p !== "any") q.set("period", p);
    setParams(q, { replace: true });
  };
  const all = state.kind === "ok" ? state.trips : [];
  const list = all.filter((t) => (status === "all" || t.status === status) && (period === "any" || daysAgo(t.finishedAt) < Number(period)));
  const days = DAYS.filter((d) => list.some((t) => dayBucket(t.finishedAt) === d));
  const completed = list.filter((t) => t.status === "completed").length;
  const filtered = status !== "all" || period !== "any";
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Trip history" back={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your trips</h1>
        <p className="screen__sub">Rides you've driven. Earnings aren't shown yet because fares aren't connected.</p>
        {state.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 20 }}>Loading your trips…</p>}
        {state.kind === "error" && <div style={{ marginTop: 20 }}><ErrorState title="Couldn't load your trips" body={state.message} /></div>}
        {state.kind === "ok" && (
          <>
            <div className="pills" style={{ marginTop: 20 }} role="group" aria-label="Filter by status">
              {D_STATUSES.map((f) => <button key={f} className="pill" aria-pressed={status === f} onClick={() => set({ status: f })}>{f[0].toUpperCase() + f.slice(1)}</button>)}
            </div>
            <div className="pills" style={{ marginTop: 10 }} role="group" aria-label="Filter by period">
              {D_PERIODS.map(([v, l]) => <button key={v} className="pill" aria-pressed={period === v} onClick={() => set({ period: v })}>{l}</button>)}
            </div>
            <div className="row" style={{ marginTop: 18, minHeight: 28 }}>
              <p className="row__sub" role="status" aria-live="polite" style={{ margin: 0 }}>{list.length} {list.length === 1 ? "trip" : "trips"} · {completed} completed</p>
              <span className="grow" />
              {filtered && <button className="linkish linkish--sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
            </div>
            {days.map((d) => (
              <section key={d} aria-label={d}>
                <h2 className="day">{d}</h2>
                <div className="stack" style={{ gap: 11 }}>
                  {list.filter((t) => dayBucket(t.finishedAt) === d).map((t) => (
                    <Link key={t.id} to={`/driver/trips/${t.id}`} className="txrow trip" aria-label={`${t.pickup} to ${t.destination}, ${t.status}`}>
                      <span className="item__icon"><Icon name="car" size={20} /></span>
                      <span className="row__main">
                        <span className="row__title">{t.pickup} → {t.destination}</span>
                        <span className="row__sub">{whenLabel(t.finishedAt)} · {t.riderName ?? "Rider"}</span>
                      </span>
                      <span className={`chip ${t.status === "completed" ? "chip--paid" : "chip--muted"}`}>{t.status === "completed" ? "Completed" : "Cancelled"}</span>
                      <Icon name="chevron" size={18} />
                    </Link>
                  ))}
                </div>
              </section>
            ))}
            {!days.length && (
              all.length === 0
                ? <EmptyState title="No trips yet" body="Rides you drive will appear here." />
                : <>
                    <EmptyState title="No trips match" body="Try changing or clearing your filters." />
                    {filtered && <Button variant="secondary" style={{ marginTop: 12 }} onClick={() => setParams({}, { replace: true })}>Clear filters</Button>}
                  </>
            )}
          </>
        )}
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}

export function DriverTripDetailLive() {
  const { id } = useParams();
  const nav = useNavigate();
  const svc = useDriverService();
  const state = useTrips(svc.history);
  const t = state.kind === "ok" ? state.trips.find((x) => x.id === id) : undefined;
  const done = t?.status === "completed";
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Trip" bell={false} />
        {state.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 24 }}>Loading trip…</p>}
        {state.kind === "error" && <div style={{ marginTop: 24 }}><ErrorState title="Couldn't load the trip" body={state.message} /></div>}
        {state.kind === "ok" && !t && (
          <>
            <EmptyState title="Trip not found" body="We couldn't find that trip." />
            <Button style={{ marginTop: 16 }} onClick={() => nav("/driver/trips", { replace: true })}>Back to trip history</Button>
          </>
        )}
        {t && (
          <div className="stack" style={{ marginTop: 20, gap: 16 }}>
            <GlassCard className="">
              <div className="row">
                <div className="row__main">
                  <p className="row__sub">Earnings</p>
                  <p className="screen__title" style={{ marginTop: 2 }}>{done ? "Not set yet" : "None"}</p>
                </div>
                <span className={`chip ${done ? "chip--paid" : "chip--muted"}`}>{done ? "Completed" : "Cancelled"}</span>
              </div>
              <p className="row__sub" style={{ marginTop: 10 }}>{whenLabel(t.finishedAt)}</p>
            </GlassCard>
            <KeyValueCard rows={[["Pickup", t.pickup], ["Drop-off", t.destination], ["Rider", t.riderName ?? "Rider"], ["Payment method", payName(t.payment)]]} />
            {!done && <p className="note-text">This trip was cancelled, so there are no earnings to show.</p>}
            <p className="note-text">Riders are shown by first name only. Earnings, distance and trip time aren't available yet because fares and routes aren't connected.</p>
            <p className="link-row"><Link to="/help">Contact support about this trip</Link></p>
          </div>
        )}
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
