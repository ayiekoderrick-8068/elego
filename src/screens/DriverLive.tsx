import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDriverService, type DriverResult, type DriverRide, type DriverService, type TripStep } from "../driver/service";
import { BottomSheet, Button, EmptyState, ErrorState, Header } from "../ui/components";
import { KeyValueCard, MapView } from "../ui/ride";
import { useToast } from "../ui/Toast";

/* Driver screens backed by a connected dispatch service. Everything shown here comes from the server:
   no sample passenger, fare or route is mixed in, and a step is only shown as done after the server confirms it. */

type Load<T> = { kind: "loading" } | { kind: "ok"; data: T } | { kind: "error"; message: string };

function useLoad<T>(fn: () => Promise<DriverResult<T>>, everyMs = 0, enabled = true) {
  const [state, setState] = useState<Load<T>>({ kind: "loading" });
  const latest = useRef(fn);
  latest.current = fn;
  const reload = useCallback(async () => {
    const r = await latest.current();
    setState(r.status === "ok" ? { kind: "ok", data: r.data } : { kind: "error", message: r.message });
  }, []);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const r = await latest.current();
      if (!alive) return;
      setState(r.status === "ok" ? { kind: "ok", data: r.data } : { kind: "error", message: r.message });
      if (everyMs) timer = setTimeout(tick, everyMs);
    };
    void tick();
    return () => { alive = false; clearTimeout(timer); };
  }, [enabled, everyMs]);
  return { state, reload };
}

const typeName = (t: string) => (t === "electric" ? "Elego Electric" : t === "standard" ? "Standard" : t);
const payName = (p: string) => ({ mpesa: "M-Pesa", wallet: "Wallet", card: "Card", cash: "Cash" } as Record<string, string>)[p] ?? p;
const NO_FARE = "Fare isn't set yet";

/** Dashboard: nearby requests from the server (only while online). */
export function LiveRequests({ online }: { online: boolean }) {
  const nav = useNavigate();
  const svc = useDriverService() as Required<DriverService>;
  const { state: cur } = useLoad(() => svc.current(), 0, true);
  const { state } = useLoad(() => svc.requests(), 5000, online);
  if (cur.kind === "ok" && cur.data) {
    const to = cur.data.status === "accepted" ? "/driver/pickup" : "/driver/active";
    return (
      <div className="req">
        <span className="req__eyebrow">Ride in progress</span>
        <p className="req__route">{cur.data.pickup} → {cur.data.destination}</p>
        <div style={{ marginTop: 16 }}><Button onClick={() => nav(to)}>Resume ride</Button></div>
      </div>
    );
  }
  if (!online) return <p className="screen__sub">Go online to receive ride requests.</p>;
  if (state.kind === "loading") return <p className="screen__sub" role="status">Looking for requests…</p>;
  if (state.kind === "error") return <ErrorState title="Couldn't load requests" body={state.message} />;
  if (!state.data.length) return <p className="screen__sub" role="status">No requests right now. New ones appear here automatically.</p>;
  const r = state.data[0];
  return (
    <div className="req">
      <span className="req__eyebrow">New ride request</span>
      <span className="req__meta">{typeName(r.rideType)} · {payName(r.payment)}</span>
      <hr />
      <p className="req__route">{r.pickup} → {r.destination}</p>
      <div style={{ marginTop: 16 }}><Button onClick={() => nav(`/driver/request?id=${encodeURIComponent(r.id)}`)}>View request</Button></div>
    </div>
  );
}

/** Review a request, then accept it (the server decides if it is still available). */
export function LiveRequest() {
  const nav = useNavigate();
  const toast = useToast();
  const svc = useDriverService() as Required<DriverService>;
  const [params] = useSearchParams();
  const id = params.get("id");
  const { state, reload } = useLoad(() => svc.requests());
  const [busy, setBusy] = useState(false);
  const r = state.kind === "ok" ? state.data.find((x) => x.id === id) : undefined;

  async function accept() {
    if (!r) return;
    setBusy(true);
    try {
      const res = await svc.accept(r.id);
      if (res.status === "ok") nav("/driver/pickup", { replace: true });
      else { toast(res.message, "error"); void reload(); }
    } finally { setBusy(false); }
  }

  return (
    <main className="screen">
      <Header title="Ride request" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>New ride request</h1>
      {state.kind === "loading" && <p className="screen__sub" role="status">Loading request…</p>}
      {state.kind === "error" && <ErrorState title="Couldn't load the request" body={state.message} />}
      {state.kind === "ok" && !r && <EmptyState title="Request no longer available" body="Another driver may have accepted it, or the rider cancelled." />}
      {r && (
        <>
          <p className="screen__sub">A passenger is looking for a ride.</p>
          <div className="glass fare-card" style={{ marginTop: 31 }}>
            <span className="req__meta">Fare</span>
            <strong className="req__fare" style={{ fontSize: 20 }}>{NO_FARE}</strong>
            <span className="req__meta">{payName(r.payment)} · {typeName(r.rideType)}</span>
          </div>
          <div style={{ marginTop: 20 }}>
            <KeyValueCard rows={[["Pickup", r.pickup], ["Drop-off", r.destination]]} />
          </div>
        </>
      )}
      <div className="grow" />
      <div className="cta cta--low stack" style={{ gap: 16 }}>
        {r && <Button disabled={busy} onClick={accept}>{busy ? "Accepting…" : "Accept ride"}</Button>}
        <Button variant="secondary" onClick={() => nav("/driver")}>{r ? "Decline request" : "Back to dashboard"}</Button>
      </div>
    </main>
  );
}

function useStep(svc: Required<DriverService>, reload: () => Promise<void>) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (id: string, to: TripStep): Promise<DriverRide | null> => {
    setBusy(true);
    try {
      const res = await svc.advance(id, to);
      if (res.status === "ok") return res.data;
      toast(res.message, "error");
      void reload();
      return null;
    } finally { setBusy(false); }
  };
  return { busy, run };
}

/** Head to pickup. "I've arrived" is recorded by the server. */
export function LivePickup() {
  const nav = useNavigate();
  const toast = useToast();
  const svc = useDriverService() as Required<DriverService>;
  const { state, reload } = useLoad(() => svc.current());
  const { busy, run } = useStep(svc, reload);
  const ride = state.kind === "ok" ? state.data : null;

  useEffect(() => { if (ride && ride.status !== "accepted") nav("/driver/active", { replace: true }); }, [ride, nav]);

  return (
    <main className="screen">
      <Header title="Pickup" />
      {state.kind === "loading" && <p className="screen__sub" role="status">Loading your ride…</p>}
      {state.kind === "error" && <ErrorState title="Couldn't load your ride" body={state.message} />}
      {state.kind === "ok" && !ride && <EmptyState title="No ride to pick up" body="Accept a request from the dashboard to start a ride." />}
      {ride && (
        <>
          <div style={{ marginTop: 12 }}><MapView height={330} /></div>
          <BottomSheet label="Head to pickup">
            <h2>Head to pickup</h2>
            <p style={{ fontSize: 15, fontWeight: 700, margin: "18px 0 8px" }}>{ride.pickup}</p>
            <p className="sheet__sub" style={{ marginTop: 0, fontSize: 12 }}>Heading to {ride.destination}</p>
            <hr />
            <div className="row" style={{ gap: 20 }}>
              <button className="linkish" onClick={() => nav("/messages")}>Message passenger</button>
              <button className="linkish" onClick={() => toast("Calling isn't connected yet.", "error")}>Call</button>
            </div>
          </BottomSheet>
        </>
      )}
      <div className="grow" />
      <div className="cta">
        {ride ? <Button disabled={busy} onClick={async () => { if (await run(ride.id, "arrived")) nav("/driver/active"); }}>{busy ? "Saving…" : "I've arrived"}</Button>
          : <Button variant="secondary" onClick={() => nav("/driver")}>Back to dashboard</Button>}
      </div>
    </main>
  );
}

/** Active trip: start the trip once the rider is in, then complete it. */
export function LiveActive() {
  const nav = useNavigate();
  const toast = useToast();
  const svc = useDriverService() as Required<DriverService>;
  const { state, reload } = useLoad(() => svc.current());
  const { busy, run } = useStep(svc, reload);
  const ride = state.kind === "ok" ? state.data : null;

  return (
    <main className="screen">
      <Header title="Active ride" />
      {state.kind === "loading" && <p className="screen__sub" role="status">Loading your ride…</p>}
      {state.kind === "error" && <ErrorState title="Couldn't load your ride" body={state.message} />}
      {state.kind === "ok" && !ride && <EmptyState title="No active ride" body="Accept a request from the dashboard to start a ride." />}
      {ride && (
        <>
          <div style={{ marginTop: 12 }}><MapView height={330} /></div>
          <BottomSheet label={ride.status === "in_progress" ? "Trip in progress" : "Waiting for rider"}>
            <h2>{ride.status === "in_progress" ? "Trip in progress" : "Waiting for rider"}</h2>
            <p className="sheet__sub" style={{ marginTop: 22, fontSize: 12 }}>Destination</p>
            <p style={{ fontSize: 17, fontWeight: 700, margin: "6px 0 8px" }}>{ride.destination}</p>
            <p className="sheet__sub" style={{ marginTop: 0, fontSize: 12 }}>{payName(ride.payment)} · {typeName(ride.rideType)}</p>
            <button className="linkish" style={{ marginTop: 14 }} onClick={() => toast("Safety & support isn't connected yet.", "error")}>Safety &amp; support</button>
          </BottomSheet>
        </>
      )}
      <div className="grow" />
      <div className="cta">
        {ride?.status === "arrived" && (
          <Button disabled={busy} onClick={async () => { if (await run(ride.id, "in_progress")) void reload(); }}>{busy ? "Saving…" : "Start trip"}</Button>
        )}
        {ride?.status === "in_progress" && (
          <Button disabled={busy} onClick={async () => { if (await run(ride.id, "completed")) { toast("Trip completed."); nav("/driver"); } }}>{busy ? "Saving…" : "Complete ride"}</Button>
        )}
        {!ride && state.kind !== "loading" && <Button variant="secondary" onClick={() => nav("/driver")}>Back to dashboard</Button>}
      </div>
    </main>
  );
}
