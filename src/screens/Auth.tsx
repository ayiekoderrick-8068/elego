import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import type { OtpPurpose, Role } from "../auth/service";
import { isEmail, isEmailOrPhone, isKenyanMobile, passwordError } from "../lib/validate";
import { Button, Field, Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { MapView } from "../ui/ride";
import { markOnboarded } from "../splash/launch";
import { useToast } from "../ui/Toast";


/** Small inline error banner for service failures. */
const Banner = ({ text }: { text: string | null }) => (text ? <p className="field__error" role="alert" style={{ fontSize: 13 }}>{text}</p> : null);


/* 17 Electric mobility onboarding. Only slide 1 exists in the master board; slides 2-3 are built from the design system
   (same layout, SVG icon plates instead of photography) and their copy only describes what the app really does. */
const SLIDES = [
  { title: "Go electric.", sub: "Cleaner rides for everyday journeys.", head: "Designed for the way Nairobi moves.", art: "scooter" as const },
  { title: "Ride in a few taps.", sub: "From pickup to drop-off, simply.", head: "Choose where to go, see the fare, then confirm.", art: "pin" as const },
  { title: "Help is close by.", sub: "Support when you need it.", head: "Reach help and safety information from inside the app.", art: "shield" as const },
];

export function Onboarding() {
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const slide = SLIDES[i];
  const last = i === SLIDES.length - 1;
  const done = () => { markOnboarded(); nav("/welcome", { replace: true }); };
  return (
    <main className="screen">
      {i > 0 && (
        <button type="button" className="icon-btn onb__back" aria-label="Previous slide" onClick={() => setI(i - 1)}><Icon name="back" /></button>
      )}
      <h1 className="screen__title" style={{ fontSize: 28, fontWeight: 800, marginTop: i > 0 ? 13 : 57 }}>{slide.title}</h1>
      <p className="screen__sub">{slide.sub}</p>
      <div className="onb glass">
        {slide.art === "scooter"
          ? <img src="/assets/scooter.png" alt="Electric scooter" width="262" height="196" />
          : <div className="onb__plate" role="img" aria-label={slide.art === "pin" ? "Map pin" : "Shield with a check mark"}><Icon name={slide.art} size={96} /></div>}
      </div>
      <div className="dots" role="img" aria-label={`Slide ${i + 1} of ${SLIDES.length}`}>
        {SLIDES.map((_, n) => <i key={n} data-on={n === i} />)}
      </div>
      <h2 className="section" style={{ fontSize: 19, margin: "36px 0 0" }}>{slide.head}</h2>
      <div className="grow" />
      <div className="cta stack" style={{ gap: 16, paddingBottom: "calc(var(--safe-bottom) + 9px)" }}>
        <Button onClick={last ? done : () => setI(i + 1)}>{last ? "Get started" : "Next"}</Button>
        <Button variant="text" style={{ alignSelf: "center", color: "var(--text-2)", fontWeight: 500, minHeight: 44, minWidth: 88, visibility: last ? "hidden" : "visible" }} disabled={last} onClick={done}>Skip</Button>
      </div>
    </main>
  );
}

/* 01 Welcome */
export function Welcome() {
  const nav = useNavigate();
  return (
    <main className="screen screen--welcome">
      <div className="wordmark wordmark--xl" style={{ marginTop: 14, marginLeft: 4 }}>elego</div>
      <p className="screen__sub" style={{ marginTop: 0, fontSize: 15 }}>Clean rides ahead.</p>
      <div style={{ marginTop: 48 }}><MapView cars={[[22, 44], [74, 69]]} height={222} /></div>
      <div className="glass welcome-card">
        <h1>Move cleaner.<br />Go further.</h1>
        <p className="screen__sub" style={{ marginTop: 14 }}>Your everyday ride, made electric.</p>
      </div>
      <div className="stack" style={{ gap: 17, marginTop: 38 }}>
        <Button onClick={() => nav("/register")}>Get started</Button>
        <Button variant="secondary" onClick={() => nav("/login")}>I already have an account</Button>
      </div>
      <div className="grow" />
      <p className="fine" style={{ padding: "20px 0 calc(var(--safe-bottom) + 2px)" }}>Nairobi, Kenya &nbsp;·&nbsp; Ride with purpose</p>
    </main>
  );
}

/* 02 Login — validation is real; sign-in goes through the auth service (unavailable until a backend exists). */
export function Login() {
  const nav = useNavigate();
  const toast = useToast();
  const { service, signIn } = useAuth();
  const [role, setRole] = useState<Role>("passenger");
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [errs, setErrs] = useState<{ id?: string; pw?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const next = { id: isEmailOrPhone(id.trim()) ? undefined : "Enter a valid email or phone number", pw: passwordError(pw) };
    setErrs(next);
    if (next.id || next.pw) return;
    setBusy(true);
    try {
      const res = await service.signIn({ id: id.trim(), password: pw, role });
      if (res.ok) { signIn(res.data.role); nav(res.data.role === "driver" ? "/driver" : "/home", { replace: true }); }
      else setError(res.message);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <main className="screen">
      <Header title="Sign in" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Welcome back</h1>
      <p className="screen__sub">Sign in to continue your journey.</p>
      <form className="stack" style={{ marginTop: 24, gap: 14 }} onSubmit={submit} noValidate>
        <div className="pills" style={{ gridTemplateColumns: "1fr 1fr" }} role="group" aria-label="Account type">
          <button type="button" className="pill" aria-pressed={role === "passenger"} onClick={() => setRole("passenger")}>Passenger</button>
          <button type="button" className="pill" aria-pressed={role === "driver"} onClick={() => setRole("driver")}>Driver</button>
        </div>
        <Field label="Email or phone" placeholder="Enter email or phone" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} error={errs.id} />
        <Field label="Password" type="password" placeholder="Enter password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errs.pw} />
        <Link to="/forgot-password" className="link-row" style={{ alignSelf: "flex-end", fontSize: 12, fontWeight: 700, color: "var(--accent-strong)", minHeight: 44, display: "inline-flex", alignItems: "center" }}>Forgot password?</Link>
        <Banner text={error} />
        <Button type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        <p className="divider-or">or</p>
        <Button type="button" variant="secondary" onClick={() => toast("Google sign-in isn't connected yet.", "error")}>Continue with Google</Button>
        <p className="link-row" style={{ marginTop: 14 }}>New to Elego? &nbsp;<Link to="/register">Create account</Link></p>
      </form>
    </main>
  );
}

/* 12 Registration */
export function Register() {
  const nav = useNavigate();
  const toast = useToast();
  const { service, signIn } = useAuth();
  const [f, setF] = useState({ name: "", phone: "", email: "", pw: "", pw2: "" });
  const [terms, setTerms] = useState(false);
  const [errs, setErrs] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const next = {
      name: f.name.trim().length < 2 ? "Enter your full name" : undefined,
      phone: isKenyanMobile(f.phone) ? undefined : "Enter a valid Safaricom number, e.g. 0712 345 678",
      email: f.email.trim() && !isEmail(f.email) ? "Enter a valid email address" : undefined,
      pw: passwordError(f.pw),
      pw2: f.pw2 !== f.pw ? "Passwords don't match" : undefined,
      terms: terms ? undefined : "Please accept the Terms and Privacy Policy",
    };
    setErrs(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    try {
      const res = await service.register({ name: f.name.trim(), phone: f.phone.replace(/[\s-]/g, ""), email: f.email.trim() || undefined, password: f.pw });
      if (res.ok) {
        // A server that signs the new user in returns their role; otherwise continue to the code step.
        if (res.data && res.data.role) { signIn(res.data.role); nav("/home", { replace: true }); }
        else nav("/verify-otp?purpose=register");
      }
      else setError(res.message);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }

  return (
    <main className="screen">
      <Header title="Register" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Create account</h1>
      <p className="screen__sub">Start your journey with Elego.</p>
      <form className="stack" style={{ marginTop: 24, gap: 14 }} onSubmit={submit} noValidate>
        <Field label="Full name" placeholder="Full name" hideLabel autoComplete="name" value={f.name} onChange={set("name")} error={errs.name} />
        <Field label="Phone number" placeholder="Phone number" hideLabel type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} error={errs.phone} />
        <Field label="Email (optional)" placeholder="Email (optional)" hideLabel type="email" autoComplete="email" value={f.email} onChange={set("email")} error={errs.email} />
        <Field label="Password" placeholder="Password" hideLabel type="password" autoComplete="new-password" value={f.pw} onChange={set("pw")} error={errs.pw} />
        <Field label="Confirm password" placeholder="Confirm password" hideLabel type="password" autoComplete="new-password" value={f.pw2} onChange={set("pw2")} error={errs.pw2} />
        <label className="checkrow">
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>I agree to the Terms and Privacy Policy.</span>
        </label>
        {errs.terms && <span className="field__error" role="alert">{errs.terms}</span>}
        <Banner text={error} />
        <Button type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
        <Button type="button" variant="secondary" onClick={() => toast("Google sign-up isn't connected yet.", "error")}>Continue with Google</Button>
        <p className="link-row" style={{ marginTop: 6 }}>Already registered? &nbsp;<Link to="/login">Sign in</Link></p>
      </form>
    </main>
  );
}

const RESEND_SECONDS = 30;
const mmss = (s: number) => `00:${String(s).padStart(2, "0")}`;

/* 13 OTP verification */
export function VerifyOtp() {
  const nav = useNavigate();
  const toast = useToast();
  const { service, signIn } = useAuth();
  const [q] = useSearchParams();
  const purpose: OtpPurpose = q.get("purpose") === "reset" ? "reset" : "register";
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [left, setLeft] = useState(RESEND_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const code = digits.join("");

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const put = (i: number, v: string) => {
    const d = v.replace(/\D/g, "").slice(-1);
    setDigits((a) => a.map((x, k) => (k === i ? d : x)));
    if (d && i < 5) refs.current[i + 1]?.focus();
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const t = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!t) return;
    e.preventDefault();
    setDigits(Array.from({ length: 6 }, (_, k) => t[k] ?? ""));
    refs.current[Math.min(t.length, 5)]?.focus();
  };

  async function verify() {
    setError(null);
    setBusy(true);
    try {
      const res = await service.verifyOtp({ purpose, code });
      if (!res.ok) { setError(res.message); return; }
      if (purpose === "reset") nav("/reset-password", { replace: true });
      else if (res.data.role) { signIn(res.data.role); nav(res.data.role === "driver" ? "/driver" : "/home", { replace: true }); }
      else nav("/login", { replace: true });
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }
  async function resend() {
    const res = await service.requestOtp({ purpose });
    if (res.ok) { setLeft(RESEND_SECONDS); toast("A new code is on its way."); }
    else setError(res.message);
  }

  return (
    <main className="screen">
      <Header title="Verify code" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Check your phone</h1>
      <p className="screen__sub">Enter the 6-digit verification code.</p>
      <div className="otp" style={{ marginTop: 54 }} data-invalid={error ? "true" : undefined} role="group" aria-label="Verification code">
        {digits.map((d, i) => (
          <input key={i} ref={(el) => { refs.current[i] = el; }} value={d} placeholder="–" inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"}
            aria-label={`Digit ${i + 1}`} maxLength={1} onChange={(e) => put(i, e.target.value)} onKeyDown={(e) => onKey(i, e)} onPaste={onPaste} />
        ))}
      </div>
      <div style={{ marginTop: 36 }}><Button disabled={code.length < 6 || busy} onClick={verify}>{busy ? "Verifying…" : "Verify code"}</Button></div>
      <Banner text={error} />
      <p className="eyebrow" style={{ textAlign: "center", marginTop: 28, fontSize: 13 }} aria-live="polite">
        {left > 0 ? `Resend code in ${mmss(left)}` : <button className="linkish" style={{ fontSize: 13 }} onClick={resend}>Resend code</button>}
      </p>
      <h2 className="section" style={{ fontSize: 15, margin: "55px 0 8px" }}>Didn't receive a code?</h2>
      <p className="note-text">Check the number you entered or try again.</p>
    </main>
  );
}

/* 18 Forgot password */
export function ForgotPassword() {
  const nav = useNavigate();
  const { service } = useAuth();
  const [id, setId] = useState("");
  const [err, setErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isEmailOrPhone(id.trim())) { setErr("Enter a valid email or phone number"); return; }
    setErr(undefined);
    setBusy(true);
    try {
      const res = await service.requestPasswordReset({ id: id.trim() });
      if (res.ok) nav("/verify-otp?purpose=reset");
      else setError(res.message);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }
  return (
    <main className="screen">
      <Header title="Recovery" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Forgot password?</h1>
      <p className="screen__sub">We'll send a verification code to your account.</p>
      <form className="stack" style={{ marginTop: 46, gap: 30 }} onSubmit={submit} noValidate>
        <Field large label="Email or phone number" placeholder="Enter email or phone" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} error={err} />
        <Banner text={error} />
        <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send verification code"}</Button>
        <p className="link-row"><Link to="/login">Back to sign in</Link></p>
      </form>
    </main>
  );
}

/* 15 Reset password */
export function ResetPassword() {
  const nav = useNavigate();
  const toast = useToast();
  const { service } = useAuth();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errs, setErrs] = useState<{ pw?: string; pw2?: string }>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const next = { pw: passwordError(pw), pw2: pw2 !== pw ? "Passwords don't match" : undefined };
    setErrs(next);
    if (next.pw || next.pw2) return;
    setBusy(true);
    try {
      const res = await service.resetPassword({ password: pw });
      if (res.ok) { toast("Password updated. Sign in with your new password."); nav("/login", { replace: true }); }
      else setError(res.message);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setBusy(false); }
  }
  return (
    <main className="screen">
      <Header title="Reset password" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>New password</h1>
      <p className="screen__sub">Choose a secure password for your account.</p>
      <form className="stack" style={{ marginTop: 46, gap: 23 }} onSubmit={submit} noValidate>
        <Field label="New password" type="password" placeholder="Enter new password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errs.pw} />
        <Field label="Confirm password" type="password" placeholder="Confirm new password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={errs.pw2} />
        <p className="hint-left" style={{ marginBottom: 14 }}>Use a unique password with at least 8 characters.</p>
        <Banner text={error} />
        <Button type="submit" disabled={busy}>{busy ? "Updating…" : "Reset password"}</Button>
        <p className="link-row"><Link to="/login">Back to sign in</Link></p>
      </form>
    </main>
  );
}
