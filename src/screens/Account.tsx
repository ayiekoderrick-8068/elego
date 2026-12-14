import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { SAMPLE_PROFILE } from "../demo/sample";
import { Icon, type IconName } from "../ui/Icon";
import { Button, Dock, DRIVER_TABS, GlassCard, Header, ThemeControl } from "../ui/components";

const Row = ({ icon, label, to, danger, onClick }: { icon: IconName; label: string; to?: string; danger?: boolean; onClick?: () => void }) => {
  const nav = useNavigate();
  return (
    <button className={`menu__row${danger ? " menu__row--danger" : ""}`} onClick={() => (onClick ? onClick() : to && nav(to))}>
      <Icon name={icon} size={22} /><span>{label}</span>
      {!danger && <span className="menu__chev"><Icon name="chevron" size={18} /></span>}
    </button>
  );
};

/* 34 Account. No auth/profile backend yet: profile details are DEMO placeholders shown only for a signed-in role. */
export function Account() {
  const { role, signOut } = useAuth();
  const nav = useNavigate();
  const driver = role === "driver";
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Account" back={false} />
        <div className="stack" style={{ marginTop: 16, gap: 8 }}>
          {role ? (
            <GlassCard className="profile">
              <div className="avatar" aria-hidden="true">{SAMPLE_PROFILE.name[0]}</div>
              <div className="row__main">
                <p className="row__title" style={{ fontSize: 18 }}>{SAMPLE_PROFILE.name}</p>
                <p className="row__sub">{driver ? "Driver" : "Passenger"} · {SAMPLE_PROFILE.phone}</p>
                <p className="row__sub">Sample profile — account service not connected</p>
              </div>
            </GlassCard>
          ) : (
            <GlassCard className="profile">
              <div className="avatar" aria-hidden="true"><Icon name="account" size={28} /></div>
              <div className="row__main">
                <p className="row__title" style={{ fontSize: 18 }}>You're not signed in</p>
                <p className="row__sub">Sign in to see your profile and trips.</p>
              </div>
            </GlassCard>
          )}
          {!role && <Button onClick={() => nav("/login")}>Sign in</Button>}

          {role && (
            <>
              <h2 className="menu__label">Profile</h2>
              <div className="menu">
                <Row icon="edit" label="Edit profile" to="/profile/edit" />
                <Row icon="lock" label="Security" to="/security" />
                <Row icon="shield" label="Your data & privacy" to="/account/data" />
                {!driver && <Row icon="pin" label="Saved places" to="/places" />}
                {driver && <Row icon="car" label="Vehicle details" to="/driver/vehicle" />}
                {driver && <Row icon="star" label="Ratings & reviews" to="/driver/ratings" />}
                <Row icon="wallet" label={driver ? "Earnings" : "Wallet & payments"} to={driver ? "/driver/earnings" : "/wallet"} />
                {!driver && <Row icon="card" label="Payment methods" to="/payment-methods" />}
                {!driver && <Row icon="tag" label="Promo codes" to="/promo" />}
              </div>
            </>
          )}
          <h2 className="menu__label">Preferences</h2>
          <div className="menu"><Row icon="bell" label="Notifications" to="/notifications" /></div>
          <GlassCard className="">
            <p className="row__title" style={{ marginBottom: 12 }}><Icon name="sun" size={18} /> Appearance</p>
            <ThemeControl />
          </GlassCard>
          <h2 className="menu__label">Support</h2>
          <div className="menu"><Row icon="shield" label="Safety centre" to="/safety" /><Row icon="help" label="Help & support" to="/help" /></div>
          {role && <div className="menu" style={{ marginTop: 16 }}><Row icon="logout" label="Sign out" danger onClick={() => { signOut(); nav("/login", { replace: true }); }} /></div>}
        </div>
      </main>
      <Dock tabs={driver ? DRIVER_TABS : undefined} />
    </>
  );
}
