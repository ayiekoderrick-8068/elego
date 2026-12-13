import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useBooking } from "../booking/BookingContext";
import { kes } from "../demo/sample";
import { CANCEL_REASONS, parseStage, useRides } from "../rides/service";
import { Button, Header, ErrorState } from "../ui/components";
import { SuccessCard } from "../ui/ride";
import { useToast } from "../ui/Toast";

/* Cancel ride. Two truthful paths:
   - A connected ride service confirms the cancellation -> "Ride cancelled".
   - No service: while still searching nothing was ever sent to a driver, so clearing the request on this device is accurate.
     After a driver is shown as arriving there is nothing real to cancel, so we say the ride was NOT cancelled. */
export function CancelRide() {
  const nav = useNavigate();
  const toast = useToast();
  const rides = useRides();
  const { booking, update } = useBooking();
  const [params] = useSearchParams();
  const stage = parseStage(params.get("stage"));
  const [reason, setReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const clear = () => update({ destination: "", pickupNote: "", scheduledFor: undefined });

  async function confirm() {
    setError(null);
    if (!rides.cancel) {
      if (stage === "searching") { clear(); setDone("Your request was cleared. It hadn't been sent to any driver, so nothing was charged."); return; }
      setError("Ride services aren't connected yet, so this ride was not cancelled.");
      return;
    }
    setBusy(true);
    try {
      const res = await rides.cancel({ stage, reason: reason ?? undefined });
      if (res.status === "confirmed") { clear(); setDone(res.message ?? "Your ride was cancelled."); toast("Ride cancelled."); }
      else setError(res.message);
    } catch { setError("Something went wrong. Your ride was not cancelled."); }
    finally { setBusy(false); }
  }

  if (done) {
    return (
      <main className="screen">
        <Header title="Cancel ride" back={false} bell={false} />
        <div style={{ marginTop: 28 }}><SuccessCard title="Ride cancelled" sub={done} /></div>
        <div className="grow" />
        <div className="cta"><Button onClick={() => nav("/home", { replace: true })}>Back to home</Button></div>
      </main>
    );
  }

  const back = stage === "searching" ? "/finding-driver" : "/ride/tracking";
  return (
    <main className="screen">
      <Header title="Cancel ride" bell={false} />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Cancel this ride?</h1>
      <p className="screen__sub">{booking.pickup.split(",")[0]} → {booking.destination || "Destination"} · {booking.ride.name} · {kes(booking.ride.fare)}</p>
      <h2 className="menu__label">Why are you cancelling? <span className="row__sub">(optional)</span></h2>
      <div className="stack" style={{ gap: 10 }} role="radiogroup" aria-label="Reason for cancelling">
        {CANCEL_REASONS[stage].map((r) => (
          <button key={r} type="button" role="radio" aria-checked={reason === r} className="reason" onClick={() => setReason(reason === r ? null : r)}>
            <span className="reason__dot" aria-hidden="true" />{r}
          </button>
        ))}
      </div>
      <p className="note-text" style={{ marginTop: 14 }}>
        {stage === "searching" ? "No driver has accepted this request yet." : "Cancellation fee rules aren't connected yet, so no fee is shown or charged in this preview."}
        {" "}Your reason isn't sent anywhere until ride services are connected.
      </p>
      {error && <div style={{ marginTop: 14 }}><ErrorState title="Not cancelled" body={error} /></div>}
      <div className="grow" />
      <div className="cta stack" style={{ gap: 12 }}>
        <Button variant="danger" disabled={busy} onClick={confirm}>{busy ? "Cancelling…" : "Cancel ride"}</Button>
        <Button variant="secondary" onClick={() => nav(back, { replace: true })}>Keep my ride</Button>
      </div>
      <p className="link-row link-row--end"><Link to="/help">Need help with this ride?</Link></p>
    </main>
  );
}
