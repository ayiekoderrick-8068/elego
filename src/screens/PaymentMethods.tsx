import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useBooking } from "../booking/BookingContext";
import { SAMPLE_WALLET_BALANCE, kes } from "../demo/sample";
import { formatPhone } from "../lib/phone";
import { MAX_NUMBERS, paymentPrefs, usePaymentPrefs, validateNumber, type DefaultMethod, type SavedNumber } from "../payments/preferences";
import { Button, EmptyState, Field, Header } from "../ui/components";
import { Icon, type IconName } from "../ui/Icon";
import { useToast } from "../ui/Toast";

const DEFAULTS: { id: DefaultMethod; icon: IconName; title: string; sub: string }[] = [
  { id: "mpesa", icon: "phone", title: "M-Pesa", sub: "Pay with mobile money" },
  { id: "wallet", icon: "wallet", title: "Elego wallet", sub: `Sample balance ${kes(SAMPLE_WALLET_BALANCE)}` },
  { id: "cash", icon: "card", title: "Cash", sub: "Pay at the end of your ride" },
];

/* Payment methods management (passengers). Preferences live on this device only (see payments/preferences.ts). Elego has no payment
   provider: numbers are not verified, nothing is linked to an account, and card details are deliberately never collected. */
export function PaymentMethods() {
  const toast = useToast();
  const { update } = useBooking();
  const prefs = usePaymentPrefs();
  const [adding, setAdding] = useState(false);
  const [phone, setPhone] = useState("");
  const [err, setErr] = useState<string | undefined>();
  const [confirming, setConfirming] = useState<SavedNumber | null>(null);
  const full = prefs.numbers.length >= MAX_NUMBERS;

  const choose = (m: DefaultMethod) => {
    paymentPrefs.setDefault(prefs.defaultMethod === m ? null : m);
    if (prefs.defaultMethod !== m) { update({ payment: m }); toast("Default payment method updated."); }
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    const v = validateNumber(phone, prefs.numbers);
    setErr(v);
    if (v) return;
    const res = paymentPrefs.addNumber(phone);
    if (!res.ok) { setErr(res.error); return; }
    toast("Number saved.");
    setPhone(""); setAdding(false);
  }

  return (
    <main className="screen">
      <Header title="Payment methods" bell={false} />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Payment methods</h1>
      <p className="screen__sub">Choose your default and save numbers for quicker checkout. <span>Saved on this device only.</span></p>

      <h2 className="menu__label">Default for rides</h2>
      <div className="stack" style={{ gap: 10 }} role="radiogroup" aria-label="Default payment method">
        {DEFAULTS.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={prefs.defaultMethod === o.id} className={`item item--compact ${prefs.defaultMethod === o.id ? "item--selected" : ""}`} onClick={() => choose(o.id)}>
            <span className="item__icon item__icon--plain"><Icon name={o.icon} size={20} /></span>
            <span className="row__main"><span className="row__title">{o.title}</span><span className="row__sub">{o.sub}</span></span>
            {prefs.defaultMethod === o.id && <span className="item__selected">Default</span>}
          </button>
        ))}
      </div>
      <p className="note-text" style={{ marginTop: 10 }}>You can still pick a different method for each ride.</p>

      <h2 className="menu__label">M-Pesa numbers</h2>
      <div className="stack" style={{ gap: 11 }}>
        {prefs.numbers.map((n) => (
          <div key={n.id} className="place-card">
            <div className="place-card__main" style={{ cursor: "default" }}>
              <span className="item__icon"><Icon name="phone" size={22} /></span>
              <span className="row__main"><span className="row__title">{formatPhone(n.phone)}</span><span className="row__sub">Not verified</span></span>
            </div>
            <div className="place-card__actions">
              <button className="linkish linkish--sm place-card__del" aria-label={`Remove ${formatPhone(n.phone)}`} onClick={() => setConfirming(n)}>Remove</button>
            </div>
          </div>
        ))}
      </div>
      {!prefs.numbers.length && !adding && <EmptyState title="No saved numbers" body="Save a number to pre-fill deposits and withdrawals." />}
      {adding ? (
        <form className="stack" style={{ gap: 16, marginTop: 16 }} onSubmit={submit} noValidate aria-label="Add an M-Pesa number">
          <Field label="M-Pesa number" type="tel" inputMode="tel" autoComplete="tel" placeholder="07XX XXX XXX" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} error={err} />
          <p className="hint-left">Saving a number doesn't link or verify it. You'll still confirm each payment with your M-Pesa PIN.</p>
          <div className="sheet__actions">
            <Button type="button" variant="secondary" onClick={() => { setAdding(false); setErr(undefined); setPhone(""); }}>Cancel</Button>
            <Button type="submit">Save number</Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" style={{ marginTop: 14 }} disabled={full} onClick={() => setAdding(true)}>{full ? `Limit of ${MAX_NUMBERS} reached` : "Add an M-Pesa number"}</Button>
      )}

      <h2 className="menu__label">Cards</h2>
      <div className="item item--compact" aria-disabled="true" style={{ opacity: 0.75 }}>
        <span className="item__icon item__icon--plain"><Icon name="card" size={20} /></span>
        <span className="row__main"><span className="row__title">Debit / credit card</span><span className="row__sub">Not available yet</span></span>
      </div>
      <p className="note-text" style={{ marginTop: 10 }}>Card payments need a payment provider, which isn't connected. Elego won't ask for card details until it is.</p>
      <p className="link-row" style={{ marginTop: 18 }}><Link to="/wallet">Wallet & balance</Link> · <Link to="/promo">Promo codes</Link></p>

      {confirming && (
        <div className="scrim" role="presentation">
          <div className="dialog glass" role="alertdialog" aria-modal="true" aria-labelledby="pn-t" aria-describedby="pn-d">
            <h2 id="pn-t" className="row__title" style={{ fontSize: 18 }}>Remove {formatPhone(confirming.phone)}?</h2>
            <p id="pn-d" className="row__sub" style={{ marginTop: 6 }}>It will be removed from this device. You can save it again later.</p>
            <div className="sheet__actions">
              <Button variant="secondary" autoFocus onClick={() => setConfirming(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => { paymentPrefs.removeNumber(confirming.id); setConfirming(null); toast("Number removed."); }}>Remove</Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
