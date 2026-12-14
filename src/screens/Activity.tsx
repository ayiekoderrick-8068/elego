import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useBooking } from "../booking/BookingContext";
import { SAMPLE_TRIPS, SAMPLE_TRIP, kes, type SampleTrip } from "../demo/sample";
import { Button, Chip, Dock, DRIVER_TABS, EmptyState, ErrorState, GlassCard, Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { KeyValueCard } from "../ui/ride";
import { useToast } from "../ui/Toast";
import { useRides } from "../rides/service";
import { LiveReceipt, toSampleTrip, useTrips } from "./TripsLive";
import { advancedCount, applyFilters, isFiltered, parseFilters, serializeFilters, PAYMENTS, type PeriodFilter, type TripFilters } from "../lib/tripFilters";

const DAYS = ["Today", "Yesterday", "Earlier"] as const;
const PERIODS: [PeriodFilter, string][] = [["any", "Any time"], ["7", "Last 7 days"], ["30", "Last 30 days"]];

/* 7 Activity — trip history. Sample trips (DEMO); no trip-records service is connected. Filters live in the URL so Back from a receipt keeps them. */
/** Drivers have their own trip history (the sample trips here are rides taken as a passenger). */
export function Activity() {
  const { role } = useAuth();
  return role === "driver" ? <Navigate to="/driver/trips" replace /> : <PassengerActivityLoader />;
}

/** With a connected ride service the list is what the server recorded; otherwise it is the labelled sample list. */
function PassengerActivityLoader() {
  const rides = useRides();
  const state = useTrips(rides.history);
  if (!rides.history) return <ActivityView trips={SAMPLE_TRIPS} live={false} />;
  if (state.kind === "ok") return <ActivityView trips={state.trips.map((t) => toSampleTrip(t))} live />;
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Activity" back={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your trips</h1>
        {state.kind === "loading"
          ? <p className="screen__sub" role="status">Loading your trips…</p>
          : <div style={{ marginTop: 20 }}><ErrorState title="Couldn't load your trips" body={state.message} /></div>}
      </main>
      <Dock />
    </>
  );
}

function ActivityView({ trips, live }: { trips: SampleTrip[]; live: boolean }) {
  const { role } = useAuth();
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => parseFilters(params), [params]);
  const [open, setOpen] = useState(() => advancedCount(filters) > 0);
  const set = (patch: Partial<TripFilters>) => setParams(serializeFilters({ ...filters, ...patch }), { replace: true });
  const list = applyFilters(trips, filters);
  const days = DAYS.filter((d) => list.some((t) => t.day === d));
  const n = advancedCount(filters);
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Activity" back={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your trips</h1>
        <p className="screen__sub">Past rides and receipts. {!live && <span>Sample data — trip history isn't connected yet.</span>}</p>
        <div className="search" style={{ marginTop: 20 }}>
          <Icon name="search" size={20} />
          <input className="search__input" type="search" aria-label="Search trips" placeholder="Search pickup or drop-off" maxLength={60} value={filters.q} onChange={(e) => set({ q: e.target.value })} />
        </div>
        <div className="pills" style={{ marginTop: 14 }} role="group" aria-label="Filter by status">
          {(["all", "completed", "cancelled"] as const).map((f) => (
            <button key={f} className="pill" aria-pressed={filters.status === f} onClick={() => set({ status: f })}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        <button className="filter-toggle" aria-expanded={open} aria-controls="more-filters" onClick={() => setOpen((o) => !o)}>
          <Icon name="filter" size={18} /> More filters{n > 0 && <span className="filter-toggle__count" aria-label={`${n} active`}>{n}</span>}
          <span className="menu__chev" style={{ marginLeft: "auto", transform: open ? "rotate(90deg)" : undefined }}><Icon name="chevron" size={16} /></span>
        </button>
        {open && (
          <div id="more-filters" className="filter-panel" role="group" aria-label="More filters">
            <p className="filter-panel__label">Period</p>
            <div className="pills" role="group" aria-label="Period">
              {PERIODS.map(([v, l]) => <button key={v} className="pill" aria-pressed={filters.period === v} onClick={() => set({ period: v })}>{l}</button>)}
            </div>
            <p className="filter-panel__label">Payment method</p>
            <div className="pills pills--5" role="group" aria-label="Payment method">
              {(["any", ...PAYMENTS] as const).map((v) => <button key={v} className="pill pill--sm" aria-pressed={filters.pay === v} onClick={() => set({ pay: v })}>{v === "any" ? "Any" : v}</button>)}
            </div>
          </div>
        )}
        <div className="row" style={{ marginTop: 18, minHeight: 28 }}>
          <p className="row__sub" role="status" aria-live="polite" style={{ margin: 0 }}>{list.length} {list.length === 1 ? "trip" : "trips"}</p>
          <span className="grow" />
          {isFiltered(filters) && <button className="linkish linkish--sm" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}
        </div>
        {days.map((d) => (
          <section key={d} aria-label={d}>
            <h2 className="day">{d}</h2>
            <div className="stack" style={{ gap: 11 }}>
              {list.filter((t) => t.day === d).map((t) => (
                <Link key={t.id} to={`/receipt/${t.id}`} className="txrow trip" aria-label={`${t.pickup} to ${t.dropoff}, ${t.status}`}>
                  <span className="item__icon"><Icon name="car" size={20} /></span>
                  <span className="row__main"><span className="row__title">{t.pickup} → {t.dropoff}</span><span className="row__sub">{t.when}</span></span>
                  {t.status === "completed" ? (live ? <span className="chip chip--paid">Completed</span> : <span className="txrow__amt">{kes(t.fare)}</span>) : <span className="chip chip--muted">Cancelled</span>}
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!days.length && (live && trips.length === 0 ? <EmptyState title="No trips yet" body="Rides you take will appear here." /> : (
          <>
            <EmptyState title="No trips match" body="Try changing or clearing your filters." />
            {isFiltered(filters) && <Button variant="secondary" style={{ marginTop: 12 }} onClick={() => setParams({}, { replace: true })}>Clear filters</Button>}
          </>
        ))}
      </main>
      <Dock tabs={role === "driver" ? DRIVER_TABS : undefined} />
    </>
  );
}

/**
 * 8 Receipt. `/receipt/:id` shows a sample past trip; `/receipt` (from "Trip complete") is built from the current
 * booking. There is no receipt service, so this is an on-screen summary only (not a tax invoice) and has no reference number.
 */
export function Receipt() {
  const rides = useRides();
  return rides.history ? <LiveReceipt /> : <SampleReceipt />;
}
function SampleReceipt() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { booking } = useBooking();
  const past = id ? SAMPLE_TRIPS.find((t) => t.id === id) : undefined;
  if (id && !past) {
    return (
      <main className="screen">
        <Header title="Receipt" bell={false} />
        <EmptyState title="Receipt not found" body="We couldn't find that trip." />
        <Button style={{ marginTop: 16 }} onClick={() => nav("/activity", { replace: true })}>Back to activity</Button>
      </main>
    );
  }
  const PAY: Record<string, string> = { mpesa: "M-Pesa", wallet: "Wallet", card: "Card", cash: "Cash" };
  const trip: SampleTrip = past ?? {
    id: "current", daysAgo: 0, day: "Today", when: "Today", pickup: booking.pickup, dropoff: booking.destination || "Your destination",
    status: "completed", fare: booking.ride.fare, payment: PAY[booking.payment] ?? booking.payment,
    km: SAMPLE_TRIP.distanceKm, minutes: SAMPLE_TRIP.minutes, driver: "Mercy Wanjiku", vehicle: "Electric · KDM 234A",
  };
  const done = trip.status === "completed";
  const text = `Elego trip receipt\n${trip.pickup} → ${trip.dropoff}\n${trip.when}\nTotal ${kes(trip.fare)} · ${trip.payment}`;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "Elego receipt", text });
      else { await navigator.clipboard.writeText(text); toast("Receipt copied."); }
    } catch { /* cancelled or unavailable */ }
  }
  return (
    <main className="screen">
      <Header title="Receipt" bell={false} />
      <div className="stack" style={{ marginTop: 20, gap: 16 }}>
        <GlassCard className="">
          <div className="row">
            <div className="row__main">
              <p className="row__sub">Total fare</p>
              <p className="screen__title" style={{ marginTop: 2 }}>{done ? kes(trip.fare) : "No charge"}</p>
            </div>
            <Chip>{done ? "Completed" : "Cancelled"}</Chip>
          </div>
          <p className="row__sub" style={{ marginTop: 10 }}>{trip.when}</p>
        </GlassCard>
        <KeyValueCard rows={[["Pickup", trip.pickup], ["Drop-off", trip.dropoff], ...(done ? ([["Distance", `${trip.km} km`], ["Trip time", `${trip.minutes} min`], ["Driver", trip.driver], ["Vehicle", trip.vehicle], ["Payment", trip.payment]] as [string, string][]) : [])]} />
        <p className="note-text">{id ? "Sample trip — trip records aren't connected yet." : "Summary of this trip. An official invoice isn't available yet."}</p>
      </div>
      <div className="grow" />
      <div className="stack" style={{ gap: 12, padding: "20px 0 8px" }}>
        {done && <Button onClick={share}>Share receipt</Button>}
        <Button variant="secondary" onClick={() => nav("/help")}>Report an issue</Button>
      </div>
      <p className="link-row link-row--end"><Link to={id ? "/activity" : "/home"}>{id ? "Back to activity" : "Back to home"}</Link></p>
    </main>
  );
}
