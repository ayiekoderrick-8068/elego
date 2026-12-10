import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SAMPLE_DRIVER_TODAY, SAMPLE_REQUEST as R, SAMPLE_WEEK, kes } from "../demo/sample";
import { BottomSheet, Button, DRIVER_TABS, Dock, Header, HeroCard, Switch } from "../ui/components";
import { Icon } from "../ui/Icon";
import { KeyValueCard, MapView } from "../ui/ride";
import { useToast } from "../ui/Toast";

/* 06 Driver dashboard. Online state is local only: no dispatch backend yet, so no real requests arrive. */
export function DriverDashboard() {
  const nav = useNavigate();
  const [online, setOnline] = useState(true);
  return (
    <>
      <main className="screen screen--with-dock">
        <div className="header">
          <div className="wordmark">elego</div>
          <span className="grow" />
          <button className="icon-btn glass" aria-label="Notifications" onClick={() => nav("/notifications")}><Icon name="bell" size={20} /></button>
        </div>
        <h1 className="screen__title" style={{ fontSize: 27, fontWeight: 800, marginTop: 15 }}>Driver dashboard</h1>
        <div className="status-card" data-online={online} style={{ marginTop: 12 }}>
          <span className="dot" />
          <span className="grow">{online ? "You're online" : "You're offline"}</span>
          <Switch checked={online} onChange={setOnline} label="Online status" />
        </div>
        <div style={{ marginTop: 18 }}>
          <HeroCard label="Today's earnings" amount={kes(SAMPLE_DRIVER_TODAY.earnings)} sub={`${SAMPLE_DRIVER_TODAY.trips} trips completed`} />
        </div>
        <h2 className="section" style={{ margin: "30px 0 12px" }}>Nearby requests</h2>
        {online ? (
          <div className="req">
            <span className="req__eyebrow">New ride request</span>
            <strong className="req__fare">{kes(R.fare)}</strong>
            <span className="req__meta">★ {R.rating} · {R.rides} rides · {R.payment}</span>
            <hr />
            <p className="req__route">{R.pickup} → {R.dropoff}</p>
            <p className="req__meta" style={{ marginTop: 10 }}>{R.km} km · {R.minutes} min · Call on arrival</p>
            <div style={{ marginTop: 16 }}><Button onClick={() => nav("/driver/request")}>Accept ride</Button></div>
          </div>
        ) : (
          <p className="screen__sub">Go online to receive ride requests.</p>
        )}
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}

/* 26 Incoming ride request */
export function DriverRequest() {
  const nav = useNavigate();
  return (
    <main className="screen">
      <Header title="Ride request" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>New ride request</h1>
      <p className="screen__sub">A passenger is looking for a ride.</p>
      <div className="glass fare-card" style={{ marginTop: 31 }}>
        <span className="req__meta">Estimated fare</span>
        <strong className="req__fare">{kes(R.fare)}</strong>
        <span className="req__meta">{R.payment} · {R.km} km · {R.minutes} min</span>
      </div>
      <div style={{ marginTop: 20 }}>
        <KeyValueCard rows={[["Passenger", `${R.passenger} · ★ ${R.rating}`], ["Pickup", R.pickup], ["Drop-off", R.dropoff]]} />
      </div>
      <h2 className="section" style={{ fontSize: 15, margin: "26px 0 8px" }}>Rider note</h2>
      <p className="screen__sub" style={{ marginTop: 0 }}>{R.note}</p>
      <div className="grow" />
      <div className="cta cta--low stack" style={{ gap: 16 }}>
        <Button onClick={() => nav("/driver/pickup")}>Accept ride</Button>
        <Button variant="secondary" onClick={() => nav("/driver")}>Decline request</Button>
      </div>
    </main>
  );
}

/* 27 Driver pickup */
export function DriverPickup() {
  const nav = useNavigate();
  const toast = useToast();
  return (
    <main className="screen">
      <Header title="Pickup" />
      <div style={{ marginTop: 12 }}><MapView route height={330} /></div>
      <BottomSheet label="Head to pickup">
        <h2>Head to pickup</h2>
        <p className="sheet__sub">{R.passenger} · {R.pickupEtaMin} min away</p>
        <p style={{ fontSize: 15, fontWeight: 700, margin: "18px 0 8px" }}>{R.pickupAddress}</p>
        <p className="sheet__sub" style={{ marginTop: 0, fontSize: 12 }}>Call rider on arrival</p>
        <hr />
        <div className="row" style={{ gap: 20 }}>
          <button className="linkish" onClick={() => nav("/messages")}>Message passenger</button>
          <button className="linkish" onClick={() => toast("Calling isn't connected yet.", "error")}>Call</button>
        </div>
      </BottomSheet>
      <div className="grow" />
      <div className="cta"><Button onClick={() => nav("/driver/active")}>I've arrived</Button></div>
    </main>
  );
}

/* 28 Active ride */
export function DriverActiveRide() {
  const nav = useNavigate();
  const toast = useToast();
  return (
    <main className="screen">
      <Header title="Active ride" />
      <div style={{ marginTop: 12 }}><MapView route height={330} /></div>
      <BottomSheet label="Trip in progress">
        <h2>Trip in progress</h2>
        <p className="sheet__sub" style={{ marginTop: 22, fontSize: 12 }}>Destination</p>
        <p style={{ fontSize: 17, fontWeight: 700, margin: "6px 0 8px" }}>{R.destinationAddress}</p>
        <p className="sheet__sub" style={{ marginTop: 0, fontSize: 12 }}>{R.minutes} min · {R.km} km · {R.payment}</p>
        <button className="linkish" style={{ marginTop: 14 }} onClick={() => toast("Safety & support isn't connected yet.", "error")}>Safety &amp; support</button>
      </BottomSheet>
      <div className="grow" />
      <div className="cta">
        <Button onClick={() => { toast("Trip completion isn't recorded: no backend is connected.", "error"); nav("/driver"); }}>Complete ride</Button>
      </div>
    </main>
  );
}

/* 29 Driver earnings */
export function DriverEarnings() {
  const nav = useNavigate();
  const max = Math.max(...SAMPLE_WEEK.bars.map((b) => b[1]));
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Earnings" />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your earnings</h1>
        <p className="screen__sub">Track what you earn with Elego.</p>
        <div style={{ marginTop: 34 }}>
          <HeroCard flat label="This week" amount={kes(SAMPLE_WEEK.total)} sub={`${SAMPLE_WEEK.rides} completed rides`} />
        </div>
        <h2 className="section" style={{ fontSize: 15, margin: "30px 0 12px" }}>Weekly overview</h2>
        <div className="bars" role="img" aria-label="Weekly earnings chart (sample data)">
          {SAMPLE_WEEK.bars.map(([d, h], i) => (
            <div key={i} className="bars__col" data-hi={i === SAMPLE_WEEK.highlight}>
              <span className="bars__bar" style={{ height: `${(h / max) * 94}px` }} />
              <span>{d}</span>
            </div>
          ))}
        </div>
        <Link to="/payout-history" className="item item--compact" style={{ marginTop: 26 }}>
          <span className="item__icon item__icon--plain"><Icon name="wallet" size={20} /></span>
          <span className="row__main"><span className="row__title">Payout history</span><span className="row__sub">Review settlements</span></span>
          <Icon name="chevron" size={18} />
        </Link>
        <div style={{ marginTop: 34 }}><Button onClick={() => nav("/wallet/withdraw")}>Withdraw earnings</Button></div>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
