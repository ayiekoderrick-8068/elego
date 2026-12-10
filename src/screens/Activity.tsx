import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useBooking } from "../booking/BookingContext";
import { SAMPLE_TRIPS, SAMPLE_TRIP, kes, type SampleTrip } from "../demo/sample";
import { Button, Chip, Dock, DRIVER_TABS, EmptyState, GlassCard, Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { KeyValueCard } from "../ui/ride";
import { useToast } from "../ui/Toast";

type Filter = "all" | "completed" | "cancelled";
const DAYS = ["Today", "Yesterday", "Earlier"] as const;

/* 7 Activity — trip history. Sample trips (DEMO); no trip-records service is connected. */
export function Activity() {
  const { role } = useAuth();
  const [filter, setFilter] = useState<Filter>("all");
  const list = SAMPLE_TRIPS.filter((t) => filter === "all" || t.status === filter);
  const days = DAYS.filter((d) => list.some((t) => t.day === d));
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Activity" back={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your trips</h1>
        <p className="screen__sub">Past rides and receipts. <span>Sample data — trip history isn't connected yet.</span></p>
        <div className="pills" style={{ marginTop: 24 }} role="group" aria-label="Filter trips">
          {(["all", "completed", "cancelled"] as const).map((f) => (
            <button key={f} className="pill" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        {days.map((d) => (
          <section key={d} aria-label={d}>
            <h2 className="day">{d}</h2>
            <div className="stack" style={{ gap: 11 }}>
              {list.filter((t) => t.day === d).map((t) => (
                <Link key={t.id} to={`/receipt/${t.id}`} className="txrow trip" aria-label={`${t.pickup} to ${t.dropoff}, ${t.status}`}>
                  <span className="item__icon"><Icon name="car" size={20} /></span>
                  <span className="row__main"><span className="row__title">{t.pickup} → {t.dropoff}</span><span className="row__sub">{t.when}</span></span>
                  {t.status === "completed" ? <span className="txrow__amt">{kes(t.fare)}</span> : <span className="chip chip--muted">Cancelled</span>}
                </Link>
              ))}
            </div>
          </section>
        ))}
        {!days.length && <EmptyState title="No trips" body="Nothing matches this filter yet." />}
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
    id: "current", day: "Today", when: "Today", pickup: booking.pickup, dropoff: booking.destination || "Your destination",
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
