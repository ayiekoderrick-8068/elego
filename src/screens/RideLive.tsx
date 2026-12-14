import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { RATING_TAGS, useRides, type RideSnapshot } from "../rides/service";
import { BottomSheet, Button, Dock, EmptyState, ErrorState, Header } from "../ui/components";
import { Icon, Star } from "../ui/Icon";
import { KeyValueCard, MapView, SuccessCard, Tag } from "../ui/ride";
import { useToast } from "../ui/Toast";

/* Passenger ride screens backed by a connected ride service. Everything comes from the server:
   no sample driver, ETA, vehicle, distance or fare is mixed in. */

const payName = (p?: string) => ({ mpesa: "M-Pesa", wallet: "Wallet", card: "Card", cash: "Cash" } as Record<string, string>)[p ?? ""] ?? p ?? "";

type View = { kind: "loading" } | { kind: "ride"; ride: RideSnapshot } | { kind: "none" } | { kind: "error"; message: string };

/** Follow the rider's active ride. When it stops being active, ask the server how it ended. */
export function LiveRideTracking() {
  const nav = useNavigate();
  const rides = useRides();
  const [view, setView] = useState<View>({ kind: "loading" });
  const seen = useRef(false);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const r = await rides.current!();
      if (!alive) return;
      if (r.status !== "ok") { setView({ kind: "error", message: r.message }); timer = setTimeout(tick, 5000); return; }
      if (r.ride) { seen.current = true; setView({ kind: "ride", ride: r.ride }); timer = setTimeout(tick, 3000); return; }
      if (seen.current) {
        const last = await rides.last!();
        if (!alive) return;
        if (last.status === "ok" && last.ride?.state === "completed") { nav("/ride/complete", { replace: true }); return; }
        nav("/home", { replace: true });
        return;
      }
      setView({ kind: "none" });
    };
    void tick();
    return () => { alive = false; clearTimeout(timer); };
  }, [rides, nav]);

  const ride = view.kind === "ride" ? view.ride : null;
  const title = ride?.state === "arrived" ? "Your driver has arrived" : ride?.state === "in_progress" ? "Trip in progress" : "Driver on the way";

  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Your ride" />
        {view.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 24 }}>Loading your ride…</p>}
        {view.kind === "error" && <div style={{ marginTop: 24 }}><ErrorState title="Couldn't load your ride" body={view.message} /></div>}
        {view.kind === "none" && (
          <div style={{ marginTop: 24 }}>
            <EmptyState title="No ride in progress" body="Book a ride to see it here." />
            <div style={{ marginTop: 16 }}><Button onClick={() => nav("/home")}>Book a ride</Button></div>
          </div>
        )}
        {ride && (
          <>
            <div style={{ marginTop: 12 }}><MapView height={330} /></div>
            <BottomSheet label="Ride status">
              <h2>{title}</h2>
              <hr />
              <div className="row">
                <span className="avatar avatar--sm">{(ride.driverName ?? "?")[0]}</span>
                <span className="row__main"><span className="row__title">{ride.driverName ?? "Your driver"}</span><span className="row__sub">Elego driver</span></span>
              </div>
              <hr />
              <p className="row__title" style={{ fontSize: 15, fontWeight: 700 }}>Trip to {ride.destination}</p>
              <p className="sheet__meta">From {ride.pickup} · {payName(ride.payment)} · Fare isn't set yet</p>
              <div className="sheet__actions">
                <Button variant="secondary" onClick={() => nav("/safety")}><Icon name="shield" size={20} /> Safety</Button>
                <Button onClick={() => nav("/messages")}><Icon name="chat" size={20} /> Message</Button>
              </div>
              {ride.state !== "in_progress" && (
                <p className="link-row" style={{ marginTop: 8 }}><Link to="/ride/cancel?stage=arriving" className="linkish--danger">Cancel ride</Link></p>
              )}
            </BottomSheet>
          </>
        )}
      </main>
      <Dock />
    </>
  );
}

/** After the trip: only what the server recorded. Payment isn't processed by the app yet, and the screen says so. */
export function LiveTripComplete() {
  const nav = useNavigate();
  const rides = useRides();
  const [view, setView] = useState<View>({ kind: "loading" });
  useEffect(() => {
    let alive = true;
    void rides.last!().then((r) => {
      if (!alive) return;
      if (r.status !== "ok") setView({ kind: "error", message: r.message });
      else setView(r.ride ? { kind: "ride", ride: r.ride } : { kind: "none" });
    });
    return () => { alive = false; };
  }, [rides]);
  const ride = view.kind === "ride" ? view.ride : null;
  return (
    <main className="screen">
      <Header title="Trip complete" />
      {view.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 24 }}>Loading…</p>}
      {view.kind === "error" && <div style={{ marginTop: 24 }}><ErrorState title="Couldn't load your trip" body={view.message} /></div>}
      {view.kind === "none" && <div style={{ marginTop: 24 }}><EmptyState title="No trip found" body="Your completed trips will appear here." /></div>}
      {ride && ride.state !== "completed" && <div style={{ marginTop: 24 }}><EmptyState title="This trip isn't complete" body="Your latest ride hasn't finished." /></div>}
      {ride && ride.state === "completed" && (
        <>
          <div style={{ marginTop: 28 }}><SuccessCard title="You've arrived" sub="Thank you for choosing Elego." /></div>
          <div style={{ marginTop: 38 }}>
            <KeyValueCard rows={[["Driver", ride.driverName ?? "—"], ["From", ride.pickup ?? "—"], ["To", ride.destination ?? "—"], ["Payment method", payName(ride.payment)], ["Total fare", "Not set yet"]]} />
          </div>
          <p className="screen__sub" style={{ marginTop: 14 }}>Payment isn't connected yet, so nothing was charged.</p>
        </>
      )}
      <div className="grow" />
      <div className="stack" style={{ gap: 12, paddingBottom: 8 }}>
        {ride && ride.state === "completed" && rides.rate && ride.rating == null && <Button onClick={() => nav("/ride/rate")}>Rate your driver</Button>}
        <Button variant={ride && ride.state === "completed" && rides.rate && ride.rating == null ? "secondary" : "primary"} onClick={() => nav("/home")}>Back to home</Button>
      </div>
    </main>
  );
}

/** Rate the latest completed trip. Saved by the server; nothing is claimed as saved until it confirms. */
export function LiveRateRide() {
  const nav = useNavigate();
  const toast = useToast();
  const rides = useRides();
  const [view, setView] = useState<View>({ kind: "loading" });
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void rides.last!().then((r) => {
      if (!alive) return;
      if (r.status !== "ok") setView({ kind: "error", message: r.message });
      else setView(r.ride ? { kind: "ride", ride: r.ride } : { kind: "none" });
    });
    return () => { alive = false; };
  }, [rides]);
  const ride = view.kind === "ride" ? view.ride : null;
  const toggle = (t: string) => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]));

  async function submit() {
    if (!ride?.id || stars < 1) return;
    setBusy(true);
    setError(null);
    try {
      const res = await rides.rate!({ rideId: ride.id, stars, tags, comment: comment.trim() || undefined });
      if (res.status === "ok") { toast("Thanks for your feedback."); nav("/home", { replace: true }); }
      else setError(res.message);
    } catch { setError("Something went wrong. Your review was not saved."); }
    finally { setBusy(false); }
  }

  return (
    <main className="screen">
      <Header title="Review" />
      {view.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 24 }}>Loading…</p>}
      {view.kind === "error" && <div style={{ marginTop: 24 }}><ErrorState title="Couldn't load your trip" body={view.message} /></div>}
      {view.kind === "none" && <div style={{ marginTop: 24 }}><EmptyState title="Nothing to rate yet" body="Complete a trip to leave a review." /></div>}
      {ride && ride.state !== "completed" && <div style={{ marginTop: 24 }}><EmptyState title="Nothing to rate yet" body="You can rate a trip once it is complete." /></div>}
      {ride && ride.state === "completed" && ride.rating != null && (
        <div style={{ marginTop: 24 }}><EmptyState title="Already reviewed" body={`You rated this trip ${ride.rating} ${ride.rating === 1 ? "star" : "stars"}. Thank you.`} /></div>
      )}
      {ride && ride.state === "completed" && ride.rating == null && (
        <>
          <h1 className="screen__title" style={{ marginTop: 20 }}>How was your ride?</h1>
          <p className="screen__sub">Your feedback helps improve Elego.</p>
          <div className="avatar" style={{ marginTop: 28 }}>{(ride.driverName ?? "?")[0]}</div>
          <p style={{ textAlign: "center", fontSize: 18, fontWeight: 700, margin: "16px 0 18px" }}>{ride.driverName ?? "Your driver"}</p>
          <div className="stars" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setStars(n)}><Star filled={n <= stars} /></button>
            ))}
          </div>
          <div className="tags" style={{ margin: "22px 0 18px" }}>{RATING_TAGS.map((t) => <Tag key={t} on={tags.includes(t)} onClick={() => toggle(t)}>{t}</Tag>)}</div>
          <textarea className="textarea" aria-label="Comment" placeholder="Add a comment (optional)" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
          {error && <p role="alert" className="field__error" style={{ marginTop: 12 }}>{error}</p>}
        </>
      )}
      <div className="grow" />
      <div className="cta">
        {ride && ride.state === "completed" && ride.rating == null
          ? <Button disabled={busy || stars < 1} onClick={submit}>{busy ? "Saving…" : "Submit review"}</Button>
          : <Button variant="secondary" onClick={() => nav("/home")}>Back to home</Button>}
      </div>
    </main>
  );
}
