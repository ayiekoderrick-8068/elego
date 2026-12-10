import { useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { NOT_CONNECTED } from "../auth/service";
import { SAMPLE_PROFILE } from "../demo/sample";
import { isEmail, isKenyanMobile, passwordError } from "../lib/validate";
import { Button, Dock, DRIVER_TABS, EmptyState, Field, GlassCard, Header } from "../ui/components";
import { useToast } from "../ui/Toast";

const Banner = ({ text }: { text: string | null }) => (text ? <p className="field__error" role="alert" style={{ fontSize: 13 }}>{text}</p> : null);

/** Edit profile / Security need an account. UI gate only — the server must authorise every change. */
function SignedInOnly({ title, children }: { title: string; children: ReactNode }) {
  const { role } = useAuth();
  const nav = useNavigate();
  if (role) return <>{children}</>;
  return (
    <main className="screen">
      <Header title={title} bell={false} />
      <EmptyState title="Sign in required" body="Sign in to manage your account." />
      <Button style={{ marginTop: 16 }} onClick={() => nav("/login")}>Sign in</Button>
    </main>
  );
}

/* 36 Edit profile — never reports "saved" unless the account service confirms it. */
export function EditProfile() {
  const { service } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(SAMPLE_PROFILE.name);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [errs, setErrs] = useState<{ name?: string; phone?: string; email?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const next = {
      name: name.trim().length < 2 ? "Enter your full name" : undefined,
      phone: !isKenyanMobile(phone) ? "Enter a valid Kenyan mobile number" : undefined,
      email: email && !isEmail(email) ? "Enter a valid email address" : undefined,
    };
    setErrs(next);
    if (next.name || next.phone || next.email) return;
    if (!service.updateProfile) { setError(NOT_CONNECTED); return; }
    setBusy(true);
    try {
      const res = await service.updateProfile({ name: name.trim(), phone: phone.replace(/[\s-]/g, ""), email: email.trim() || undefined });
      if (res.ok) toast("Profile updated."); else setError(res.message);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }
  return (
    <SignedInOnly title="Edit profile">
      <main className="screen">
        <Header title="Edit profile" bell={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your details</h1>
        <p className="screen__sub">Keep your contact details up to date.</p>
        <form className="stack" style={{ marginTop: 32, gap: 20 }} onSubmit={submit} noValidate>
          <Field label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} />
          <Field label="Phone number" type="tel" inputMode="tel" autoComplete="tel" placeholder="07XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} error={errs.phone} />
          <Field label="Email (optional)" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={errs.email} />
          <p className="hint-left">Changing your phone number may require a verification code.</p>
          <Banner text={error} />
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</Button>
        </form>
      </main>
    </SignedInOnly>
  );
}

/* 37 Security — change password. Two-step verification isn't offered until a backend can enforce it. */
export function Security() {
  const { service } = useAuth();
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errs, setErrs] = useState<{ cur?: string; pw?: string; pw2?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const next = {
      cur: cur ? undefined : "Enter your current password",
      pw: passwordError(pw) ?? (pw === cur ? "Choose a different password" : undefined),
      pw2: pw2 !== pw ? "Passwords don't match" : undefined,
    };
    setErrs(next);
    if (next.cur || next.pw || next.pw2) return;
    if (!service.changePassword) { setError(NOT_CONNECTED); return; }
    setBusy(true);
    try {
      const res = await service.changePassword({ current: cur, next: pw });
      if (res.ok) { toast("Password changed."); setCur(""); setPw(""); setPw2(""); } else setError(res.message);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }
  return (
    <SignedInOnly title="Security">
      <main className="screen">
        <Header title="Security" bell={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Password</h1>
        <p className="screen__sub">Use a unique password you don't use anywhere else.</p>
        <form className="stack" style={{ marginTop: 28, gap: 20 }} onSubmit={submit} noValidate>
          <Field label="Current password" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} error={errs.cur} />
          <Field label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errs.pw} />
          <Field label="Confirm new password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errs.pw2} />
          <Banner text={error} />
          <Button type="submit" disabled={busy}>{busy ? "Updating…" : "Change password"}</Button>
        </form>
        <div style={{ marginTop: 24 }}><GlassCard className="">
          <p className="row__title">Two-step verification</p>
          <p className="row__sub">Not available yet. It will appear here once Elego can enforce it on the server.</p>
        </GlassCard></div>
        <p className="note-text" style={{ margin: "20px 0 32px" }}>Elego will never ask for your password, PIN or one-time code by phone, SMS or chat.</p>
      </main>
    </SignedInOnly>
  );
}

const FAQ: [string, string][] = [
  ["How do I book a ride?", "From Home, choose a destination, confirm your pickup, pick a ride type and a payment method, then confirm."],
  ["How do I add money to my wallet?", "Open Wallet, tap Deposit, choose a method and amount. Your balance updates only after the payment provider confirms the payment."],
  ["Why hasn't my deposit appeared?", "Deposits are credited when the provider confirms them. If you were charged and nothing appears, contact support with the transaction time and amount."],
  ["How do I change my password?", "Go to Account → Security → Change password. If you've forgotten it, use \"Forgot password\" on the sign-in screen."],
  ["How are drivers paid?", "Drivers can see their earnings under Earnings and withdraw to their registered payout method."],
];
const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim();

/* 38 Help & support — FAQ is generic guidance; contact details come only from configuration (none invented). */
export function Help() {
  const { role } = useAuth();
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Help & support" bell={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>How can we help?</h1>
        <p className="screen__sub">Answers to common questions.</p>
        <div className="menu" style={{ marginTop: 24 }}>
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq">
              <summary className="faq__q">{q}</summary>
              <p className="faq__a">{a}</p>
            </details>
          ))}
        </div>
        <h2 className="menu__label">Contact us</h2>
        <GlassCard className="">
          {SUPPORT_EMAIL ? (
            <>
              <p className="row__title">Email support</p>
              <p className="row__sub"><a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: "var(--accent-strong)", fontWeight: 600 }}>{SUPPORT_EMAIL}</a></p>
            </>
          ) : (
            <>
              <p className="row__title">Support contact not configured</p>
              <p className="row__sub">Support details haven't been set up for this build yet.</p>
            </>
          )}
        </GlassCard>
      </main>
      <Dock tabs={role === "driver" ? DRIVER_TABS : undefined} />
    </>
  );
}
