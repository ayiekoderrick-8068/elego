import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { QUICK_REPLIES, SAMPLE_DRIVER, SAMPLE_MESSAGES, SAMPLE_REQUEST } from "../demo/sample";
import { useMessaging } from "../messages/service";
import { Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { LiveMessages } from "./MessagesLive";

type Status = "sending" | "sent" | "failed";
interface Msg { id: string; from: "me" | "them"; text: string; time: string; status?: Status; error?: string }
const MAX = 500;
const now = () => new Date().toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false });

/* 35 Messages — trip chat. History is DEMO; a message is "sent" only when the messaging service confirms it. */
export function Messages() {
  return useMessaging().list ? <LiveMessages /> : <SampleMessages />;
}
function SampleMessages() {
  const { role } = useAuth();
  const svc = useMessaging();
  const other = role === "driver" ? SAMPLE_REQUEST.passenger : SAMPLE_DRIVER.name;
  const [msgs, setMsgs] = useState<Msg[]>(SAMPLE_MESSAGES);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: "end" }); }, [msgs]);

  async function deliver(id: string, body: string) {
    setMsgs((l) => l.map((m) => (m.id === id ? { ...m, status: "sending", error: undefined } : m)));
    try {
      const res = await svc.send({ text: body });
      setMsgs((l) => l.map((m) => (m.id === id ? (res.ok ? { ...m, status: "sent" } : { ...m, status: "failed", error: res.message }) : m)));
    } catch {
      setMsgs((l) => l.map((m) => (m.id === id ? { ...m, status: "failed", error: "Couldn't send. Try again." } : m)));
    }
  }
  function send(body: string) {
    const t = body.trim().slice(0, MAX);
    if (!t) return;
    const id = `me-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setMsgs((l) => [...l, { id, from: "me", text: t, time: now(), status: "sending" }]);
    setText("");
    void deliver(id, t);
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); };

  return (
    <main className="screen chat">
      <Header title={other} bell={false} />
      <p className="note-text" style={{ margin: "10px 0 6px", textAlign: "center" }}>Sample conversation — messaging isn't connected yet.</p>
      <div className="chat__list" role="log" aria-label={`Conversation with ${other}`} aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={`bubble-row bubble-row--${m.from}`}>
            <div className={`bubble bubble--${m.from}${m.status === "failed" ? " bubble--failed" : ""}`}>{m.text}</div>
            <span className="bubble__meta">
              {m.time}
              {m.status === "sending" && " · Sending…"}
              {m.status === "sent" && " · Sent"}
              {m.status === "failed" && <> · <span role="alert">Not sent. {m.error}</span> <button className="linkish linkish--sm" onClick={() => void deliver(m.id, m.text)}>Retry</button></>}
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
    </main>
  );
}
