import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { NOT_CONNECTED } from "../auth/service";
import { saveFile } from "../lib/download";
import { Button, EmptyState, Field, GlassCard, Header } from "../ui/components";
import { useToast } from "../ui/Toast";

const Banner = ({ text }: { text: string | null }) => (text ? <p className="field__error" role="alert" style={{ fontSize: 13 }}>{text}</p> : null);

/* Your data & privacy: download a copy of your data, or delete your account. Both need your password and both are
   done by the server — this screen never claims a download or a deletion happened unless the server confirmed it. */
export function YourData() {
  const { role, service, signOut } = useAuth();
  const nav = useNavigate();
  const toast = useToast();

  const [pw, setPw] = useState("");
  const [pwErr, setPwErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirming, setConfirming] = useState(false);
  const [dpw, setDpw] = useState("");
  const [typed, setTyped] = useState("");
  const [dBusy, setDBusy] = useState(false);
  const [dError, setDError] = useState<string | null>(null);

  if (!role) {
    return (
      <main className="screen">
        <Header title="Your data" bell={false} />
        <EmptyState title="Sign in required" body="Sign in to manage your data." />
        <Button style={{ marginTop: 16 }} onClick={() => nav("/login")}>Sign in</Button>
      </main>
    );
  }

  async function download(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!pw) { setPwErr("Enter your password to continue"); return; }
    setPwErr(undefined);
    if (!service.exportData) { setError(NOT_CONNECTED); return; }
    setBusy(true);
    try {
      const res = await service.exportData({ password: pw });
      if (res.ok) { saveFile(res.data.filename, res.data.contents); toast("Your data was downloaded."); setPw(""); }
      else setError(res.message);
    } catch { setError("Something went wrong. Nothing was downloaded."); }
    finally { setBusy(false); }
  }

  const canDelete = dpw.length > 0 && typed.trim().toUpperCase() === "DELETE" && !dBusy;
  async function remove() {
    setDError(null);
    if (!service.deleteAccount) { setDError(NOT_CONNECTED); return; }
    setDBusy(true);
    try {
      const res = await service.deleteAccount({ password: dpw });
      if (res.ok) { toast("Your account was deleted."); signOut(); nav("/login", { replace: true }); }
      else setDError(res.message);
    } catch { setDError("Something went wrong. Your account was not deleted."); }
    finally { setDBusy(false); }
  }
  const closeDialog = () => { setConfirming(false); setDpw(""); setTyped(""); setDError(null); };

  return (
    <main className="screen">
      <Header title="Your data" bell={false} />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Your data &amp; privacy</h1>
      <p className="screen__sub">Get a copy of your data, or delete your account. Both ask for your password.</p>

      <h2 className="menu__label" style={{ marginTop: 28 }}>Download your data</h2>
      <GlassCard className="">
        <p className="row__sub">A file with your profile, trips, reviews, messages, saved places and trusted contacts. It doesn't include your password.</p>
        <form className="stack" style={{ marginTop: 16, gap: 16 }} onSubmit={download} noValidate>
          <Field label="Password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} error={pwErr} />
          <Banner text={error} />
          <Button type="submit" variant="secondary" disabled={busy}>{busy ? "Preparing…" : "Download my data"}</Button>
        </form>
      </GlassCard>

      <h2 className="menu__label" style={{ marginTop: 28 }}>Delete your account</h2>
      <GlassCard className="">
        <p className="row__title">This can't be undone.</p>
        <ul className="row__sub" style={{ margin: "10px 0 0", paddingLeft: 18 }}>
          <li>Your name, phone number, email and password are erased and you are signed out everywhere.</li>
          <li>Your saved places, trusted contacts, messages you sent and the words in reviews you wrote are deleted.</li>
          <li>The pickup and drop-off addresses of your trips are removed.</li>
          <li>Trips stay in the other person's history as "Deleted user", and star ratings you gave are kept without your comments.</li>
          <li>You can't delete while a ride is in progress.</li>
        </ul>
        <div style={{ marginTop: 16 }}><Button variant="danger" onClick={() => setConfirming(true)}>Delete my account…</Button></div>
      </GlassCard>
      <p className="note-text" style={{ margin: "20px 0 32px" }}>Questions about your data? Use Help &amp; support.</p>

      {confirming && (
        <div className="scrim" role="presentation">
          <div className="dialog glass" role="alertdialog" aria-modal="true" aria-labelledby="da-t" aria-describedby="da-d">
            <h2 id="da-t" className="row__title" style={{ fontSize: 18 }}>Delete your account?</h2>
            <p id="da-d" className="row__sub" style={{ marginTop: 6 }}>This permanently erases your account and can't be undone.</p>
            <div className="stack" style={{ marginTop: 14, gap: 14 }}>
              <Field label="Password" type="password" autoComplete="current-password" value={dpw} onChange={(e) => setDpw(e.target.value)} />
              <Field label="Type DELETE to confirm" autoComplete="off" autoCapitalize="characters" value={typed} onChange={(e) => setTyped(e.target.value)} />
              <Banner text={dError} />
            </div>
            <div className="sheet__actions">
              <Button variant="secondary" autoFocus onClick={closeDialog}>Cancel</Button>
              <Button variant="danger" disabled={!canDelete} onClick={remove}>{dBusy ? "Deleting…" : "Delete forever"}</Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
