import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MAX_CODE, codeError, normalizeCode, usePromos } from "../promos/service";
import { Button, EmptyState, Field, Header } from "../ui/components";

/* Promo codes. With no promotions service nothing can be redeemed, so submitting reports that plainly and never shows a discount.
   The code is only sent to a connected service; it is not stored on the device. */
export function PromoCodes() {
  const promos = usePromos();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setResult(null);
    const v = codeError(code);
    setErr(v);
    if (v) return;
    if (!promos.redeem) { setResult({ ok: false, message: "Promo codes aren't connected yet. Your code wasn't applied and nothing was changed." }); return; }
    setBusy(true);
    try {
      const res = await promos.redeem(normalizeCode(code));
      setResult({ ok: res.status === "applied", message: res.message });
      if (res.status === "applied") setCode("");
    } catch { setResult({ ok: false, message: "Something went wrong. Your code wasn't applied." }); }
    finally { setBusy(false); }
  }

  return (
    <main className="screen">
      <Header title="Promo codes" bell={false} />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Promo codes</h1>
      <p className="screen__sub">Have a code? Enter it to see if it applies to your account.</p>
      <form className="stack" style={{ gap: 16, marginTop: 24 }} onSubmit={submit} noValidate>
        <Field label="Promo code" placeholder="e.g. WELCOME10" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={MAX_CODE + 10}
          value={code} onChange={(e) => { setCode(e.target.value); setErr(undefined); setResult(null); }} error={err} />
        <Button type="submit" disabled={busy}>{busy ? "Checking…" : "Apply code"}</Button>
      </form>
      {result && (
        <p className={result.ok ? "note-text" : "field__error"} role={result.ok ? "status" : "alert"} style={{ marginTop: 16, fontSize: 14 }}>{result.message}</p>
      )}
      <h2 className="menu__label">Your promos</h2>
      <EmptyState title="No active promos" body="Codes you apply will appear here once promotions are connected." />
      <p className="link-row" style={{ marginTop: 18 }}><Link to="/help">Help & support</Link></p>
    </main>
  );
}
