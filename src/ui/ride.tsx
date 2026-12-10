import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { SAMPLE_CARS, SAMPLE_ROUTE, SAMPLE_ROUTE_TALL } from "../demo/sample";

/* ---------- Map (static artwork backdrop; no live map provider connected yet) ---------- */
export function MapView({ route = false, cars = false, height = 237, bleed = false, children }: {
  route?: boolean | "tall"; cars?: boolean | [number, number][]; height?: number; bleed?: boolean; children?: ReactNode;
}) {
  const pts = route === "tall" ? SAMPLE_ROUTE_TALL : SAMPLE_ROUTE;
  const first = pts[0], last = pts[pts.length - 1];
  const d = pts.map((p) => p.join(",")).join(" ");
  return (
    <div className={`map ${bleed ? "map--bleed" : ""}`} style={{ height }} role="img" aria-label="Map preview">
      {route && (
        <svg className="map__route" viewBox={`0 0 350 ${height}`} preserveAspectRatio="xMidYMin meet" aria-hidden="true">
          <polyline points={d} fill="none" stroke="#fff" strokeWidth="8" strokeLinejoin="miter" />
          <polyline points={d} fill="none" stroke="var(--c-emerald)" strokeWidth="5" strokeLinejoin="miter" />
          <circle cx={first[0]} cy={first[1]} r="7" fill="var(--c-emerald)" stroke="#fff" strokeWidth="2.5" />
          <rect x={last[0] - 6} y={last[1] - 6} width="12" height="12" rx="2" fill="var(--c-forest)" stroke="#fff" strokeWidth="2" />
        </svg>
      )}
      {cars && (Array.isArray(cars) ? cars : SAMPLE_CARS).map(([x, y], i) => (
        <span key={i} className="map__car" style={{ left: `${x}%`, top: `${y}%` }}><Icon name="car" size={18} /></span>
      ))}
      {children}
    </div>
  );
}
/* ---------- Rows & cards ---------- */
export function PlaceRow({ icon = "pin", title, sub, onClick }: { icon?: IconName; title: string; sub: string; onClick?: () => void }) {
  return (
    <button className="item" onClick={onClick}>
      <span className="item__icon"><Icon name={icon} size={20} /></span>
      <span className="row__main"><span className="row__title">{title}</span><span className="row__sub">{sub}</span></span>
      <Icon name="chevron" size={18} />
    </button>
  );
}

export function RideOptionCard({ name, meta, fare, selected, onClick }: { name: string; meta: string; fare: string; selected: boolean; onClick: () => void }) {
  return (
    <button className={`item item--ride ${selected ? "item--selected" : ""}`} aria-pressed={selected} onClick={onClick}>
      <span className="item__icon item__icon--plain"><Icon name="car" size={24} /></span>
      <span className="row__main"><span className="row__title">{name}</span><span className="row__sub">{meta}</span></span>
      <span className="item__fare">{fare}</span>
    </button>
  );
}

export function PaymentOption({ icon, title, sub, selected, onClick, label = true, lean }: { icon: IconName; title: string; sub: string; selected: boolean; onClick: () => void; label?: boolean; lean?: boolean }) {
  return (
    <button className={`item ${lean ? "item--lean" : ""} ${selected ? "item--selected" : ""}`} aria-pressed={selected} onClick={onClick}>
      <span className="item__icon item__icon--plain"><Icon name={icon} size={20} /></span>
      <span className="row__main"><span className="row__title">{title}</span><span className="row__sub">{sub}</span></span>
      {selected && label ? <span className="item__selected">Selected</span> : <Icon name="chevron" size={18} />}
    </button>
  );
}

export function KeyValueCard({ rows }: { rows: [string, string][] }) {
  return (
    <div className="kv">
      {rows.map(([k, v]) => (
        <div className="kv__row" key={k}><span className="kv__k">{k}</span><span className="kv__v">{v}</span></div>
      ))}
    </div>
  );
}

export function Tag({ children, on, onClick }: { children: ReactNode; on: boolean; onClick: () => void }) {
  return <button className={`tag ${on ? "tag--on" : ""}`} aria-pressed={on} onClick={onClick}>{children}</button>;
}

export function SuccessCard({ title, sub, icon = "check" }: { title: string; sub: string; icon?: IconName }) {
  return (
    <div className="glass success">
      <span className="success__badge"><Icon name={icon} size={26} /></span>
      <strong className="success__title">{title}</strong>
      <span className="success__sub">{sub}</span>
    </div>
  );
}
