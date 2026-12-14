import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MAX_CONTACTS, MAX_NAME, contacts, formatPhone, useTrustedContacts, validateContact, type ContactErrors, type TrustedContact } from "../safety/contacts";
import { useAuth } from "../auth/AuthContext";
import { useSyncActive } from "../sync/SyncProvider";
import { Button, Dock, DRIVER_TABS, EmptyState, Field, Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { useToast } from "../ui/Toast";

/** Kenya emergency numbers. Calls go through the phone's own dialer; Elego is not involved and cannot dispatch anyone. */
const EMERGENCY = [
  { number: "999", label: "Police & emergency" },
  { number: "112", label: "General emergency" },
] as const;

const TIPS = [
  "Check the number plate and driver name match the app before you get in.",
  "Sit in the back seat and keep your seatbelt on.",
  "Tell someone you trust where you are going.",
  "If something feels wrong, ask to stop in a busy, well-lit place.",
];

/* Safety centre. Emergency numbers are real tel: links; trusted contacts live on this device only and are never notified by Elego.
   Live trip sharing needs a backend and is shown as unavailable. */
export function Safety() {
  const { role } = useAuth();
  const toast = useToast();
  const list = useTrustedContacts();
  const synced = useSyncActive();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errs, setErrs] = useState<ContactErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<TrustedContact | null>(null);
  const full = list.length >= MAX_CONTACTS;

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const v = validateContact({ name, phone }, list);
    setErrs(v);
    if (v.name || v.phone) return;
    const res = contacts.add({ name, phone });
    if (!res.ok) { setError(res.error); return; }
    toast("Contact added.");
    setName(""); setPhone(""); setErrs({}); setAdding(false);
  }

  return (
    <>
      <main className={`screen ${role === "driver" ? "screen--with-dock" : ""}`}>
        <Header title="Safety centre" bell={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Safety centre</h1>
        <p className="screen__sub">Quick help and people you trust.</p>

        <h2 className="menu__label">Emergency</h2>
        <div className="stack" style={{ gap: 11 }}>
          {EMERGENCY.map((e) => (
            <a key={e.number} className="item item--compact sos" href={`tel:${e.number}`} aria-label={`Call ${e.number}, ${e.label}`}>
              <span className="item__icon"><Icon name="phone" size={20} /></span>
              <span className="row__main"><span className="row__title">Call {e.number}</span><span className="row__sub">{e.label}</span></span>
              <Icon name="chevron" size={18} />
            </a>
          ))}
        </div>
        <p className="note-text" style={{ marginTop: 10 }}>These open your phone's dialer. Elego can't contact emergency services or share your location for you.</p>

        <h2 className="menu__label">Trusted contacts</h2>
        <p className="row__sub" style={{ marginBottom: 12 }}>{synced ? "Synced with your account when you're online." : "Saved on this device only."} Elego does not notify them — use these to call someone yourself.</p>
        <div className="stack" style={{ gap: 11 }}>
          {list.map((c) => (
            <div key={c.id} className="place-card">
              <div className="place-card__main" style={{ cursor: "default" }}>
                <span className="item__icon"><Icon name="account" size={22} /></span>
                <span className="row__main"><span className="row__title">{c.name}</span><span className="row__sub">{formatPhone(c.phone)}</span></span>
              </div>
              <div className="place-card__actions">
                <a className="linkish linkish--sm" href={`tel:${c.phone}`} aria-label={`Call ${c.name}`}>Call</a>
                <button className="linkish linkish--sm place-card__del" aria-label={`Remove ${c.name}`} onClick={() => setConfirming(c)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
        {!list.length && !adding && <EmptyState title="No trusted contacts yet" body="Add someone you'd want to reach quickly." />}
        {adding ? (
          <form className="stack" style={{ gap: 16, marginTop: 16 }} onSubmit={submit} noValidate aria-label="Add a trusted contact">
            <Field label="Name" placeholder="e.g. Mum" maxLength={MAX_NAME + 10} value={name} onChange={(e) => setName(e.target.value)} error={errs.name} />
            <Field label="Mobile number" type="tel" inputMode="tel" placeholder="07XX XXX XXX" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} error={errs.phone} />
            {error && <p className="field__error" role="alert">{error}</p>}
            <div className="sheet__actions">
              <Button type="button" variant="secondary" onClick={() => { setAdding(false); setErrs({}); setError(null); }}>Cancel</Button>
              <Button type="submit">Add contact</Button>
            </div>
          </form>
        ) : (
          <Button variant="secondary" style={{ marginTop: 14 }} disabled={full} onClick={() => setAdding(true)}>{full ? `Limit of ${MAX_CONTACTS} reached` : "Add a trusted contact"}</Button>
        )}

        <h2 className="menu__label">Share my trip</h2>
        <div className="item item--compact" aria-disabled="true" style={{ opacity: 0.75 }}>
          <span className="item__icon"><Icon name="pin" size={20} /></span>
          <span className="row__main"><span className="row__title">Live trip sharing</span><span className="row__sub">Not available yet</span></span>
        </div>
        <p className="note-text" style={{ marginTop: 10 }}>Sharing a live trip needs Elego's ride service, which isn't connected. Until then, tell a contact where you are going.</p>

        <h2 className="menu__label">Safety tips</h2>
        <ul className="tips">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="link-row" style={{ marginTop: 18 }}><Link to="/help">Help & support</Link></p>
      </main>
      {role === "driver" && <Dock tabs={DRIVER_TABS} />}
      {confirming && (
        <div className="scrim" role="presentation">
          <div className="dialog glass" role="alertdialog" aria-modal="true" aria-labelledby="rm-t" aria-describedby="rm-d">
            <h2 id="rm-t" className="row__title" style={{ fontSize: 18 }}>Remove {confirming.name}?</h2>
            <p id="rm-d" className="row__sub" style={{ marginTop: 6 }}>{synced ? "They'll be removed from your account and your other devices." : "They'll be removed from this device."} You can add them again later.</p>
            <div className="sheet__actions">
              <Button variant="secondary" autoFocus onClick={() => setConfirming(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => { contacts.remove(confirming.id); setConfirming(null); toast("Contact removed."); }}>Remove</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
