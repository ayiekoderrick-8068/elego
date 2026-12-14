import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useBooking, type PaymentMethod } from "../booking/BookingContext";
import { useSavedPlaces } from "../places/store";
import { useTheme } from "../theme/ThemeProvider";
import { useRides } from "../rides/service";
import { LiveRateRide, LiveRideTracking, LiveTripComplete } from "./RideLive";
import {
  SAMPLE_DRIVER, SAMPLE_PLACES, SAMPLE_RECENT, SAMPLE_RIDES, SAMPLE_TRIP, SAMPLE_WALLET_BALANCE, kes,
} from "../demo/sample";
import { BottomSheet, Button, Dock, ErrorState, Field, Header } from "../ui/components";
import { Icon, Star } from "../ui/Icon";
import { KeyValueCard, MapView, PaymentOption, PlaceRow, RideOptionCard, SuccessCard, Tag } from "../ui/ride";
import { useToast } from "../ui/Toast";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

/** Home/Work shortcuts: use the saved address as the destination, or open "add place" when none is saved yet. */
function useShortcuts() {
  const nav = useNavigate();
  const { update } = useBooking();
  const saved = useSavedPlaces();
  const find = (kind: "home" | "work") => saved.find((p) => p.kind === kind);
  const go = (kind: "home" | "work") => {
    const p = find(kind);
    if (p) { update({ destination: p.address }); nav("/pickup"); } else nav("/places/new");
  };
  return { find, go };
}

/* 14 Dark home — dedicated dark layout (search, large map, saved-places card). Figma board frame 14. */
function DarkHome() {
  const nav = useNavigate();
  const { find, go } = useShortcuts();
  const sc = (kind: "home" | "work", icon: "home" | "briefcase", label: string) => {
    const p = find(kind);
    return (
      <button className="dark-saved__item" aria-label={p ? `${label}: ${p.address}` : `Set ${label} address`} onClick={() => go(kind)}>
        <Icon name={icon} size={22} /><span>{label}</span>
      </button>
    );
  };
  return (
    <>
      <main className="screen screen--with-dock home--dark">
        <div className="header">
          <div className="wordmark">elego</div>
          <span className="grow" />
          <button className="icon-btn icon-btn--ring" aria-label="Notifications" onClick={() => nav("/notifications")}><Icon name="bell" size={20} /></button>
        </div>
        <p className="eyebrow" style={{ marginTop: 21 }}>{greeting()}</p>
        <h1 className="hello" style={{ marginTop: 8 }}>Where to?</h1>
        <button className="search search--ring" style={{ marginTop: 15 }} onClick={() => nav("/destination")}>
          <Icon name="search" size={22} /><span>Enter your destination</span>
          <span role="link" aria-label="Schedule a ride" style={{ flex: "none", display: "grid", placeItems: "center", minWidth: 44, minHeight: 44 }}
            onClick={(e) => { e.stopPropagation(); nav("/schedule"); }}><Icon name="clock" size={22} /></span>
        </button>
        <div className="home--dark__map"><MapView cars height={285} /></div>
        <section className="dark-saved" aria-label="Saved places">
          <h2>Saved places</h2>
          <div className="pair">{sc("home", "home", "Home")}{sc("work", "briefcase", "Work")}</div>
        </section>
      </main>
      <Dock />
    </>
  );
}

/* 03 Passenger home (light) / 14 Dark home */
export function PassengerHome() {
  const nav = useNavigate();
  const { update } = useBooking();
  const { theme } = useTheme();
  const { find, go } = useShortcuts();
  if (theme === "dark") return <DarkHome />;
  const sub = (kind: "home" | "work") => find(kind)?.address ?? "Set address";
  return (
    <>
      <main className="screen screen--with-dock">
        <div className="header">
          <div className="wordmark">elego</div>
          <span className="grow" />
          <button className="icon-btn glass" aria-label="Notifications" onClick={() => nav("/notifications")}><Icon name="bell" size={20} /></button>
        </div>
        <p className="eyebrow" style={{ marginTop: 21 }}>{greeting()}</p>
        <h1 className="hello" style={{ marginTop: 8 }}>Where to?</h1>
        <button className="glass search" style={{ marginTop: 15 }} onClick={() => nav("/destination")}>
          <Icon name="search" size={22} /><span>Enter your destination</span>
          <span role="link" aria-label="Schedule a ride" style={{ flex: "none", display: "grid", placeItems: "center", minWidth: 44, minHeight: 44, color: "var(--text-2)" }}
            onClick={(e) => { e.stopPropagation(); nav("/schedule"); }}><Icon name="clock" size={22} /></span>
        </button>
        <h2 className="section" style={{ margin: "26px 0 12px" }}>Saved places</h2>
        <div className="pair">
          <button className="saved" onClick={() => go("home")}><Icon name="home" size={22} /><span className="row__main" style={{ display: "flex", flexDirection: "column" }}><span className="row__title">Home</span><span className="row__sub">{sub("home")}</span></span></button>
          <button className="saved" onClick={() => go("work")}><Icon name="briefcase" size={22} /><span className="row__main" style={{ display: "flex", flexDirection: "column" }}><span className="row__title">Work</span><span className="row__sub">{sub("work")}</span></span></button>
        </div>
        <div style={{ margin: "24px 0 19px" }}>
          <MapView cars height={212}>
            <div className="pill-over glass"><span className="dot" /> 3 rides nearby</div>
          </MapView>
        </div>
        <h2 className="section" style={{ marginBottom: 9 }}>Recent destination</h2>
        <PlaceRow title={SAMPLE_RECENT.name} sub={SAMPLE_RECENT.detail} onClick={() => { update({ destination: SAMPLE_RECENT.name }); nav("/pickup"); }} />
      </main>
      <Dock />
    </>
  );
}

/* 19 Destination search */
export function DestinationSearch() {
  const nav = useNavigate();
  const saved = useSavedPlaces();
  const { booking, update } = useBooking();
  const q = booking.destination.trim().toLowerCase();
  const places = SAMPLE_PLACES.filter((p) => !q || p.name.toLowerCase().includes(q) || p.detail.toLowerCase().includes(q));
  return (
    <main className="screen">
      <Header title="Plan ride" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Where to?</h1>
      <p className="screen__sub">Set your pickup and destination.</p>
      <div className="stack" style={{ marginTop: 24 }}>
        <Field large label="Pickup" value={booking.pickup} onChange={(e) => update({ pickup: e.target.value })} />
        <Field large label="Destination" placeholder="Search destination" autoFocus value={booking.destination} onChange={(e) => update({ destination: e.target.value })} />
      </div>
      {saved.length > 0 && (
        <>
          <h2 className="section" style={{ margin: "26px 0 12px" }}>Saved places</h2>
          <div className="stack" style={{ gap: 10 }}>
            {saved.map((p) => <PlaceRow key={p.id} icon={p.kind === "home" ? "home" : p.kind === "work" ? "briefcase" : "pin"} title={p.name} sub={p.address} onClick={() => update({ destination: p.address })} />)}
          </div>
        </>
      )}
      <h2 className="section" style={{ margin: "26px 0 12px" }}>Suggested places</h2>
      <div className="stack" style={{ gap: 10 }}>
        {places.map((p) => <PlaceRow key={p.id} title={p.name} sub={p.detail} onClick={() => update({ destination: p.name })} />)}
        {!places.length && <p className="screen__sub">No matches in the sample list. Place search isn't connected yet.</p>}
      </div>
      <div className="grow" />
      <div className="cta">
        <Button disabled={!booking.destination.trim() || !booking.pickup.trim()} onClick={() => nav("/pickup")}>Continue</Button>
      </div>
    </main>
  );
}

/* 20 Confirm pickup */
export function ConfirmPickup() {
  const nav = useNavigate();
  const { booking, update } = useBooking();
  return (
    <main className="screen">
      <Header title="Pickup" />
      <div style={{ marginTop: 12 }}><MapView route height={330} /></div>
      <BottomSheet label="Confirm pickup">
        <h2>Confirm pickup</h2>
        <p style={{ fontSize: 15, fontWeight: 700, margin: "14px 0 10px" }}>{booking.pickup}</p>
        <p className="sheet__sub">Move the map pin or edit your location.</p>
        <hr />
        <label className="row__title" htmlFor="pnote" style={{ display: "block", fontSize: 15, fontWeight: 700 }}>Pickup notes</label>
        <input id="pnote" className="field__input" style={{ height: 44, width: "100%", fontSize: 13 }} placeholder="Near the main entrance" value={booking.pickupNote} onChange={(e) => update({ pickupNote: e.target.value })} />
      </BottomSheet>
      <div className="grow" />
      <div className="cta"><Button onClick={() => nav("/choose-ride")}>Confirm pickup</Button></div>
    </main>
  );
}

/* 04 Choose ride */
export function ChooseRide() {
  const nav = useNavigate();
  const { booking, update } = useBooking();
  const dest = booking.destination || "No destination set";
  return (
    <main className="screen">
      <Header title="Choose ride" />
      <div style={{ marginTop: 14 }}><MapView route height={237} /></div>
      <div className="route-card" style={{ marginTop: 14 }}>
        <span className="route-card__line" />
        <span className="route-card__dot" />
        <div><div className="route-card__t">{booking.pickup}</div><div className="route-card__s">Pickup</div></div>
        <span className="route-card__sq" />
        <div><div className="route-card__t">{dest}</div><div className="route-card__s">Destination</div></div>
      </div>
      <h2 className="section" style={{ margin: "22px 0 12px" }}>Choose your ride</h2>
      <div className="stack" style={{ gap: 10 }}>
        {SAMPLE_RIDES.map((r) => (
          <RideOptionCard key={r.id} name={r.name} meta={[r.eta, r.trip].filter(Boolean).join(" · ")} fare={kes(r.fare)}
            selected={booking.ride.id === r.id} onClick={() => update({ ride: r })} />
        ))}
      </div>
      <div style={{ padding: "22px 0 4px" }}><Button onClick={() => nav("/finding-driver")}>Confirm ride · {kes(booking.ride.fare)}</Button></div>
      <p className="link-row"><button onClick={() => nav("/payment-method")}>{PAY_LABEL[booking.payment]} · Change payment</button></p>
    </main>
  );
}

const PAY_LABEL: Record<PaymentMethod, string> = { mpesa: "M-Pesa", wallet: "Elego wallet", card: "Card", cash: "Cash" };

/* 22 Select payment */
export function SelectPayment() {
  const nav = useNavigate();
  const { booking, update } = useBooking();
  const opts: { id: PaymentMethod; icon: "phone" | "wallet" | "card"; title: string; sub: string }[] = [
    { id: "mpesa", icon: "phone", title: "M-Pesa", sub: "Pay with mobile money" },
    { id: "wallet", icon: "wallet", title: "Elego wallet", sub: `Available balance ${kes(SAMPLE_WALLET_BALANCE)}` },
    { id: "card", icon: "card", title: "Debit / credit card", sub: "Visa or Mastercard" },
    { id: "cash", icon: "card", title: "Cash", sub: "Pay at the end of your ride" },
  ];
  return (
    <main className="screen">
      <Header title="Payment" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Payment method</h1>
      <p className="screen__sub">Choose how you'll pay for this ride.</p>
      <div className="stack" style={{ gap: 12, marginTop: 45 }}>
        {opts.map((o) => <PaymentOption key={o.id} icon={o.icon} title={o.title} sub={o.sub} selected={booking.payment === o.id} onClick={() => update({ payment: o.id })} />)}
      </div>
      <div style={{ marginTop: 31, minHeight: 66 }}><KeyValueCard rows={[["Estimated fare", kes(booking.ride.fare)]]} /></div>
      <p className="link-row" style={{ marginTop: 12 }}><Link to="/payment-methods">Manage payment methods</Link></p>
      <div className="grow" />
      <div className="cta"><Button onClick={() => nav("/choose-ride")}>Confirm payment method</Button></div>
    </main>
  );
}

/* 21 Schedule ride */
export function ScheduleRide() {
  const toast = useToast();
  const { booking, update } = useBooking();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("08:30");
  return (
    <main className="screen">
      <Header title="Schedule" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Ride later</h1>
      <p className="screen__sub">Choose a pickup date and time.</p>
      <div className="stack" style={{ marginTop: 24 }}>
        <Field large label="Pickup date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        <Field large label="Pickup time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <h2 className="section" style={{ marginTop: 6 }}>Trip summary</h2>
        <KeyValueCard rows={[["Pickup", booking.pickup], ["Destination", booking.destination || "—"], ["Ride", booking.ride.name]]} />
      </div>
      <div className="grow" />
      <div className="cta">
        <Button disabled={!booking.destination || !date || !time} onClick={() => { update({ scheduledFor: { date, time } }); toast("Scheduling isn't connected to a booking service yet.", "error"); }}>Schedule ride</Button>
      </div>
    </main>
  );
}

/* 23 Finding driver — never fabricates a match. */
export function FindingDriver() {
  const nav = useNavigate();
  const { booking } = useBooking();
  const rides = useRides();
  const connected = !!(rides.request && rides.current);
  const [timedOut, setTimedOut] = useState(false);
  // With a connected ride service the request is real and the match comes from the server; without one, nothing is sent.
  const [live, setLive] = useState<{ phase: "searching" | "matched" | "error"; driver?: string; message?: string }>({ phase: "searching" });
  const started = useRef(false);
  useEffect(() => { if (connected) return; const t = setTimeout(() => setTimedOut(true), 8000); return () => clearTimeout(t); }, [connected]);
  useEffect(() => {
    if (!connected || started.current) return;
    started.current = true;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      const r = await rides.current!();
      if (!alive) return;
      if (r.status !== "ok") { setLive({ phase: "error", message: r.message }); return; }
      if (!r.ride || r.ride.state === "cancelled") { nav("/home", { replace: true }); return; }
      if (r.ride.state !== "searching") { setLive({ phase: "matched", driver: r.ride.driverName }); return; }
      timer = setTimeout(poll, 3000);
    };
    (async () => {
      const made = await rides.request!({ pickup: booking.pickup, destination: booking.destination, rideType: booking.ride.id, payment: booking.payment });
      if (!alive) return;
      // "already have a ride in progress" is fine: keep following that ride instead of showing an error.
      if (made.status !== "ok" && !/already have a ride/i.test(made.message)) { setLive({ phase: "error", message: made.message }); return; }
      poll();
    })();
    return () => { alive = false; clearTimeout(timer); };
  }, [connected, rides, booking, nav]);
  return (
    <main className="screen">
      <Header title="Finding ride" />
      <div style={{ marginTop: 12 }}><MapView cars height={330} /></div>
      <BottomSheet label="Finding driver">
        {connected && live.phase === "error" ? (
          <ErrorState title="Couldn't request a ride" body={live.message ?? "Something went wrong."} />
        ) : connected && live.phase === "matched" ? (
          <div className="success" style={{ padding: "8px 0 4px" }} role="status">
            <span className="success__badge"><Icon name="check" size={26} /></span>
            <strong className="success__title">Driver found</strong>
            <span className="success__sub">{live.driver ? `${live.driver} accepted your request.` : "A driver accepted your request."}</span>
            <div style={{ marginTop: 12 }}><Button onClick={() => nav("/ride/tracking")}>Track ride</Button></div>
          </div>
        ) : !connected && timedOut ? (
          <ErrorState title="No drivers connected" body="Driver dispatch isn't connected yet, so this request can't be matched." />
        ) : (
          <div className="success" style={{ padding: "8px 0 4px" }} role="status">
            <span className="success__badge"><Icon name="dots" size={26} /></span>
            <strong className="success__title">Finding your driver</strong>
            <span className="success__sub">Connecting you with nearby Elego drivers…</span>
          </div>
        )}
      </BottomSheet>
      <div style={{ textAlign: "center", margin: "22px 0 0" }}>
        <p style={{ fontSize: 15, fontWeight: 700 }}>{booking.pickup.split(",")[0]} → {booking.destination || "Destination"}</p>
        <p className="screen__sub" style={{ marginTop: 8 }}>{booking.ride.name} · {kes(booking.ride.fare)}</p>
      </div>
      <div className="grow" />
      <div className="cta"><Button variant="secondary" onClick={() => nav("/ride/cancel?stage=searching")}>Cancel request</Button></div>
    </main>
  );
}

/* 05 Live tracking — sample data preview until a dispatch/tracking service exists. */
export function LiveTracking() {
  const rides = useRides();
  return rides.current && rides.last ? <LiveRideTracking /> : <SampleTracking />;
}
function SampleTracking() {
  const nav = useNavigate();
  const { booking } = useBooking();
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Your ride" />
        <div style={{ marginTop: 12 }}><MapView route="tall" height={330} /></div>
        <BottomSheet label="Ride status">
          <h2>Driver arriving</h2>
          <p className="sheet__sub">4 min away · Pickup at Westlands Road</p>
          <hr />
          <div className="row">
            <span className="avatar avatar--sm">{SAMPLE_DRIVER.name[0]}</span>
            <span className="row__main"><span className="row__title">{SAMPLE_DRIVER.name}</span><span className="row__sub">{SAMPLE_DRIVER.vehicle} · ★ {SAMPLE_DRIVER.rating}</span></span>
          </div>
          <hr />
          <p className="row__title" style={{ fontSize: 15, fontWeight: 700 }}>Trip to {booking.destination || "JKIA Terminal 1A"}</p>
          <p className="sheet__meta">{SAMPLE_TRIP.minutes} min · {SAMPLE_TRIP.distanceKm} km · {kes(booking.ride.fare)}</p>
          <div className="sheet__actions">
            <Button variant="secondary" onClick={() => nav("/safety")}><Icon name="shield" size={20} /> Safety</Button>
            <Button onClick={() => nav("/messages")}><Icon name="chat" size={20} /> Message</Button>
          </div>
          <p className="link-row" style={{ marginTop: 8 }}><Link to="/ride/cancel?stage=arriving" className="linkish--danger">Cancel ride</Link></p>
        </BottomSheet>
      </main>
      <Dock />
    </>
  );
}

/* 24 Trip complete */
export function TripComplete() {
  const rides = useRides();
  return rides.last ? <LiveTripComplete /> : <SampleTripComplete />;
}
function SampleTripComplete() {
  const nav = useNavigate();
  const { booking } = useBooking();
  return (
    <main className="screen">
      <Header title="Trip complete" />
      <div style={{ marginTop: 28 }}><SuccessCard title="You've arrived" sub="Thank you for choosing Elego." /></div>
      <div style={{ marginTop: 38 }}>
        <KeyValueCard rows={[["Distance", `${SAMPLE_TRIP.distanceKm} km`], ["Trip time", `${SAMPLE_TRIP.minutes} min`], ["Payment", SAMPLE_TRIP.payment], ["Total fare", kes(booking.ride.fare)]]} />
      </div>
      <div className="grow" />
      <div className="stack" style={{ gap: 12, paddingBottom: 8 }}>
        <Button onClick={() => nav("/ride/rate")}>Rate your driver</Button>
        <Button variant="secondary" onClick={() => nav("/receipt")}>View receipt</Button>
      </div>
      <p className="link-row link-row--end"><Link to="/home">Back to home</Link></p>
    </main>
  );
}

/* 25 Rate ride */
export function RateRide() {
  const rides = useRides();
  return rides.rate && rides.last ? <LiveRateRide /> : <SampleRateRide />;
}
function SampleRateRide() {
  const toast = useToast();
  const nav = useNavigate();
  const [stars, setStars] = useState(5);
  const [tags, setTags] = useState<string[]>(["Smooth ride", "Friendly driver"]);
  const [comment, setComment] = useState("");
  const all = ["Smooth ride", "Friendly driver", "Clean vehicle", "Safe driving"];
  const toggle = (t: string) => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));
  return (
    <main className="screen">
      <Header title="Review" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>How was your ride?</h1>
      <p className="screen__sub">Your feedback helps improve Elego.</p>
      <div className="avatar" style={{ marginTop: 28 }}>{SAMPLE_DRIVER.name[0]}</div>
      <p style={{ textAlign: "center", fontSize: 18, fontWeight: 700, margin: "16px 0 18px" }}>{SAMPLE_DRIVER.name}</p>
      <div className="stars" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setStars(n)}><Star filled={n <= stars} /></button>
        ))}
      </div>
      <div className="tags" style={{ margin: "22px 0 18px" }}>{all.map((t) => <Tag key={t} on={tags.includes(t)} onClick={() => toggle(t)}>{t}</Tag>)}</div>
      <textarea className="textarea" aria-label="Comment" placeholder="Add a comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <div className="grow" />
      <div className="cta">
        <Button onClick={() => { toast("Reviews aren't saved yet: no backend is connected.", "error"); nav("/home"); }}>Submit review</Button>
      </div>
    </main>
  );
}
