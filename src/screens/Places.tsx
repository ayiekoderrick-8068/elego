import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useBooking } from "../booking/BookingContext";
import { useSyncActive } from "../sync/SyncProvider";
import { MAX_ADDRESS, MAX_NAME, MAX_PLACES, places, useSavedPlaces, validatePlace, type PlaceKind, type SavedPlace } from "../places/store";
import { Button, EmptyState, Field, Header } from "../ui/components";
import { Icon, type IconName } from "../ui/Icon";
import { useToast } from "../ui/Toast";

const ICON: Record<PlaceKind, IconName> = { home: "home", work: "briefcase", other: "pin" };
const LABEL: Record<PlaceKind, string> = { home: "Home", work: "Work", other: "Other" };

/* Saved places — list. On-device only (see places/store.ts). Tapping a place starts a ride to it. */
export function SavedPlaces() {
  const nav = useNavigate();
  const toast = useToast();
  const { update } = useBooking();
  const list = useSavedPlaces();
  const synced = useSyncActive();
  const [confirming, setConfirming] = useState<SavedPlace | null>(null);
  const full = list.length >= MAX_PLACES;
  return (
    <main className="screen">
      <Header title="Saved places" bell={false} />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Saved places</h1>
      <p className="screen__sub">Quick access to the places you go most. {synced ? "Synced with your account when you're online." : "Saved on this device only."}</p>
      <div className="stack" style={{ marginTop: 24, gap: 12 }}>
        {list.map((p) => (
          <div key={p.id} className="place-card">
            <button className="place-card__main" aria-label={`Ride to ${p.name}, ${p.address}`} onClick={() => { update({ destination: p.address }); nav("/pickup"); }}>
              <span className="item__icon"><Icon name={ICON[p.kind]} size={22} /></span>
              <span className="row__main"><span className="row__title">{p.name}</span><span className="row__sub">{p.address}</span></span>
            </button>
            <div className="place-card__actions">
              <Link className="linkish linkish--sm" to={`/places/${p.id}/edit`} aria-label={`Edit ${p.name}`}>Edit</Link>
              <button className="linkish linkish--sm place-card__del" aria-label={`Delete ${p.name}`} onClick={() => setConfirming(p)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      {!list.length && <EmptyState title="No saved places yet" body="Add Home, Work or any place you visit often." />}
      <div className="grow" />
      <div className="cta">
        <Button disabled={full} onClick={() => nav("/places/new")}><Icon name="plus" size={20} /> Add a place</Button>
        {full && <p className="hint">You've reached the limit of {MAX_PLACES} places.</p>}
      </div>
      {confirming && (
        <div className="scrim" role="presentation">
          <div className="dialog glass" role="alertdialog" aria-modal="true" aria-labelledby="del-t" aria-describedby="del-d">
            <h2 id="del-t" className="row__title" style={{ fontSize: 18 }}>Delete {confirming.name}?</h2>
            <p id="del-d" className="row__sub" style={{ marginTop: 6 }}>{synced ? "This removes it from your account and your other devices." : "This removes it from this device."} You can add it again later.</p>
            <div className="sheet__actions">
              <Button variant="secondary" autoFocus onClick={() => setConfirming(null)}>Cancel</Button>
              <Button variant="danger" onClick={() => { places.remove(confirming.id); setConfirming(null); toast("Place deleted."); }}>Delete</Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/* Saved place — add (/places/new) or edit (/places/:id/edit). */
export function PlaceForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const list = useSavedPlaces();
  const editing = id ? list.find((p) => p.id === id) : undefined;
  const [kind, setKind] = useState<PlaceKind>(editing?.kind ?? "other");
  const [name, setName] = useState(editing?.name ?? "");
  const [address, setAddress] = useState(editing?.address ?? "");
  const [errs, setErrs] = useState<{ name?: string; address?: string; kind?: string }>({});
  const [error, setError] = useState<string | null>(null);

  if (id && !editing) {
    return (
      <main className="screen">
        <Header title="Edit place" bell={false} />
        <EmptyState title="Place not found" body="It may have been deleted." />
        <Button style={{ marginTop: 16 }} onClick={() => nav("/places", { replace: true })}>Back to saved places</Button>
      </main>
    );
  }
  const pick = (k: PlaceKind) => {
    setKind(k); setErrs((e) => ({ ...e, kind: undefined }));
    if (k !== "other" && (!name.trim() || name === LABEL.home || name === LABEL.work)) setName(LABEL[k]);
  };
  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const input = { kind, name, address };
    const v = validatePlace(input, list, editing?.id);
    setErrs(v);
    if (v.name || v.address || v.kind) return;
    const res = editing ? places.update(editing.id, input) : places.add(input);
    if (!res.ok) { setError(res.error); return; }
    toast(editing ? "Place updated." : "Place saved.");
    nav("/places", { replace: true });
  }
  return (
    <main className="screen">
      <Header title={editing ? "Edit place" : "Add a place"} bell={false} />
      <h1 className="screen__title" style={{ marginTop: 20 }}>{editing ? "Edit place" : "New place"}</h1>
      <form className="stack" style={{ marginTop: 24, gap: 20 }} onSubmit={submit} noValidate>
        <div>
          <p className="field__label" id="kind-l">Type</p>
          <div className="pills" role="group" aria-labelledby="kind-l">
            {(["home", "work", "other"] as const).map((k) => <button type="button" key={k} className="pill" aria-pressed={kind === k} onClick={() => pick(k)}>{LABEL[k]}</button>)}
          </div>
          {errs.kind && <span className="field__error" role="alert">{errs.kind}</span>}
        </div>
        <Field label="Name" placeholder="e.g. Gym" maxLength={MAX_NAME + 10} value={name} onChange={(e) => setName(e.target.value)} error={errs.name} />
        <Field label="Address" placeholder="Street, area, city" maxLength={MAX_ADDRESS + 20} value={address} onChange={(e) => setAddress(e.target.value)} error={errs.address} />
        <p className="hint-left">Addresses are typed text for now — map search and pin placement aren't connected yet.</p>
        {error && <p className="field__error" role="alert">{error}</p>}
        <Button type="submit">{editing ? "Save changes" : "Save place"}</Button>
      </form>
    </main>
  );
}
