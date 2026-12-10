import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Button, Field, Header } from "../ui/components";
import { useToast } from "../ui/Toast";

/* 01 Welcome — copy taken from the master board. Hero map/art arrives with Figma exports. */
export function Welcome() {
  return (
    <main className="screen">
      <div className="wordmark" style={{ marginTop: 24 }}>elego</div>
      <p className="screen__sub">Clean rides ahead.</p>
      <div className="grow" />
      <h1 className="screen__title" style={{ fontSize: 34, lineHeight: "38px" }}>Move cleaner.<br />Go further.</h1>
      <p className="screen__sub">Your everyday ride, made electric.</p>
      <div className="stack" style={{ margin: "24px 0 32px" }}>
        <Link to="/register" style={{ textDecoration: "none" }}><Button>Get started</Button></Link>
        <Link to="/login" style={{ textDecoration: "none" }}><Button variant="secondary">I already have an account</Button></Link>
      </div>
    </main>
  );
}

const emailOrPhone = /^(\+?\d[\d\s-]{8,14}|[^\s@]+@[^\s@]+\.[^\s@]+)$/;

/* 02 Login — validation is real; submission is NOT simulated (no auth backend connected yet). */
export function Login() {
  const toast = useToast();
  const [role, setRole] = useState<"passenger" | "driver">("passenger");
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [errs, setErrs] = useState<{ id?: string; pw?: string }>({});

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errs = {};
    if (!emailOrPhone.test(id.trim())) next.id = "Enter a valid email or phone number";
    if (pw.length < 8) next.pw = "Password must be at least 8 characters";
    setErrs(next);
    if (Object.keys(next).length) return;
    toast("Sign-in service is not connected yet.", "error");
  }

  return (
    <main className="screen">
      <Header />
      <h1 className="screen__title">Welcome back</h1>
      <p className="screen__sub">Sign in to continue your journey.</p>
      <form className="stack" style={{ marginTop: 20 }} onSubmit={submit} noValidate>
        <div className="segmented" role="group" aria-label="Account type">
          <button type="button" aria-pressed={role === "passenger"} onClick={() => setRole("passenger")}>Passenger</button>
          <button type="button" aria-pressed={role === "driver"} onClick={() => setRole("driver")}>Driver</button>
        </div>
        <Field label="Email or phone" placeholder="Enter email or phone" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} error={errs.id} />
        <Field label="Password" type="password" placeholder="Enter password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} error={errs.pw} />
        <Link to="/forgot-password" style={{ alignSelf: "flex-end", fontSize: 13, color: "var(--accent-strong)", fontWeight: 600 }}>Forgot password?</Link>
        <Button type="submit">Sign in</Button>
        <p className="screen__sub" style={{ textAlign: "center" }}>New to Elego? <Link to="/register" style={{ color: "var(--accent-strong)", fontWeight: 600 }}>Create account</Link></p>
      </form>
    </main>
  );
}
