import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { QUICK_REPLIES } from "../demo/sample";
import { useMessaging, type ChatData } from "../messages/service";
import { Button, EmptyState, ErrorState, Header } from "../ui/components";
import { Icon } from "../ui/Icon";

/* Trip chat backed by a connected messaging service. Every "them" message comes from the server; one of yours is
   shown as Sent only after the server confirms it, and a failed one can be retried without being saved twice. */

const MAX = 500;
const POLL_MS = 3000;
const clock = (ts: number) => new Date(ts).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false });
interface Pending { clientId: string; text: string; time: string; status: "sending" | "failed"; error?: string }
type Load = { kind: "loading" } | { kind: "ok"; data: ChatData } | { kind: "error"; message: string };

export function LiveMessages() {
  const nav = useNavigate();
  const svc = useMessaging();
  const [chat, setChat] = useState<Load>({ kind: "loading" });
  const [pending, setPending] = useState<Pending[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    const r = await svc.list!();
    if (!alive.current) return;
    setChat(r.ok ? { kind: "ok", data: r.data } : { kind: "error", message: r.message });
  }, [svc]);

  useEffect(() => {
    alive.current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => { await refresh(); if (alive.current) timer = setTimeout(tick, POLL_MS); };
    void tick();
    return () => { alive.current = false; clearTimeout(timer); };
  }, [refresh]);

  const server = chat.kind === "ok" ? chat.data.messages : [];
  const shown = pending.filter((p) => !server.some((m) => m.clientId === p.clientId));
  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [server.length, shown.length]);

  async function deliver(p: Pending) {
    setPending((l) => l.map((x) => (x.clientId === p.clientId ? { ...x, status: "sending", error: undefined } : x)));
    try {
      const res = await svc.send({ text: p.text, clientId: p.clientId });
      if (!alive.current) return;
      if (res.ok) { setPending((l) => l.filter((x) => x.clientId !== p.clientId)); void refresh(); }
      else setPending((l) => l.map((x) => (x.clientId === p.clientId ? { ...x, status: "failed", error: res.message } : x)));
    } catch {
      if (alive.current) setPending((l) => l.map((x) => (x.clientId === p.clientId ? { ...x, status: "failed", error: "Couldn't send. Try again." } : x)));
    }
  }
  function send(body: string) {
    const t = body.trim().slice(0, MAX);
    if (!t) return;
    const p: Pending = { clientId: `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, text: t, time: clock(Date.now()), status: "sending" };
    setPending((l) => [...l, p]);
    setText("");
    void deliver(p);
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); };

  const open = chat.kind === "ok" && chat.data.open;
  const title = chat.kind === "ok" && chat.data.other ? chat.data.other : "Messages";

  return (
    <main className="screen chat">
      <Header title={title} bell={false} />
      {chat.kind === "loading" && <p className="screen__sub" role="status" style={{ marginTop: 24 }}>Loading messages…</p>}
      {chat.kind === "error" && <div style={{ marginTop: 24 }}><ErrorState title="Couldn't load messages" body={chat.message} /></div>}
      {chat.kind === "ok" && !open && (
        <div style={{ marginTop: 24 }}>
          <EmptyState title="No active chat" body="Chat opens once a driver has accepted your ride, and closes when the trip ends." />
          <Button variant="secondary" style={{ marginTop: 16 }} onClick={() => nav(-1)}>Back</Button>
        </div>
      )}
      {open && (
        <>
          <div className="chat__list" role="log" aria-label={`Conversation with ${title}`} aria-live="polite">
            {server.length === 0 && shown.length === 0 && <p className="note-text" style={{ textAlign: "center", marginTop: 16 }}>No messages yet. Say hello.</p>}
            {server.map((m) => (
              <div key={m.id} className={`bubble-row bubble-row--${m.from}`}>
                <div className={`bubble bubble--${m.from}`}>{m.text}</div>
                <span className="bubble__meta">{clock(m.createdAt)}{m.from === "me" && " · Sent"}</span>
              </div>
            ))}
            {shown.map((m) => (
              <div key={m.clientId} className="bubble-row bubble-row--me">
                <div className={`bubble bubble--me${m.status === "failed" ? " bubble--failed" : ""}`}>{m.text}</div>
                <span className="bubble__meta">
                  {m.time}
                  {m.status === "sending" && " · Sending…"}
                  {m.status === "failed" && <> · <span role="alert">Not sent. {m.error}</span> <button className="linkish linkish--sm" onClick={() => void deliver(m)}>Retry</button></>}
                </span>
              </div>
            ))}
            <div ref={end} />
          </div>
          <div className="quick" role="group" aria-label="Quick replies">
            {QUICK_REPLIES.map((q) => <button key={q} className="pill quick__pill" onClick={() => send(q)}>{q}</button>)}
          </div>
          <form className="composer" onSubmit={submit}>
            <label className="sr-only" htmlFor="msg">Message</label>
            <input id="msg" className="composer__input" placeholder="Type a message" maxLength={MAX} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="composer__send" type="submit" aria-label="Send message" disabled={!text.trim()}><Icon name="send" size={20} /></button>
          </form>
        </>
      )}
    </main>
  );
}
