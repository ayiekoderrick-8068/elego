import { useState } from "react";
import { SAMPLE_NOTIFICATIONS, type SampleNotification } from "../demo/sample";
import { Button, Dock, EmptyState, Header } from "../ui/components";
import { Icon, type IconName } from "../ui/Icon";

const ICON: Record<SampleNotification["kind"], IconName> = { ride: "car", payment: "wallet", promo: "tag", system: "shield" };

/* 11 Notifications. Sample items (DEMO) — no notification service is connected; read state is local to this session. */
export function Notifications() {
  const [items, setItems] = useState(SAMPLE_NOTIFICATIONS);
  const unread = items.filter((n) => !n.read).length;
  const markRead = (id: string) => setItems((l) => l.map((n) => (n.id === id ? { ...n, read: true } : n)));
  const days = (["Today", "Yesterday"] as const).filter((d) => items.some((n) => n.day === d));
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Notifications" bell={false} />
        <div className="row" style={{ marginTop: 20 }}>
          <div className="row__main">
            <h1 className="screen__title" style={{ marginTop: 0 }}>Notifications</h1>
            <p className="screen__sub" aria-live="polite">{unread ? `${unread} unread` : "You're all caught up."}</p>
          </div>
          {unread > 0 && <Button variant="text" onClick={() => setItems((l) => l.map((n) => ({ ...n, read: true })))}>Mark all read</Button>}
        </div>
        {days.map((d) => (
          <section key={d} aria-label={d}>
            <h2 className="day">{d}</h2>
            <div className="stack" style={{ gap: 11 }}>
              {items.filter((n) => n.day === d).map((n) => (
                <button key={n.id} className={`notif${n.read ? "" : " notif--unread"}`} onClick={() => markRead(n.id)} aria-label={`${n.title}. ${n.body}${n.read ? "" : ". Unread"}`}>
                  <span className="notif__icon"><Icon name={ICON[n.kind]} size={20} /></span>
                  <span className="notif__body"><span className="notif__title">{n.title}</span><span className="notif__text" style={{ display: "block" }}>{n.body}</span></span>
                  <span className="notif__time">{n.time}</span>
                  {!n.read && <span className="notif__dot" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </section>
        ))}
        {!items.length && <EmptyState title="No notifications" body="Ride and payment updates will appear here." />}
      </main>
      <Dock />
    </>
  );
}
