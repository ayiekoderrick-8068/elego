import { useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "./Icon";
import { tap } from "./haptics";
import { useTheme, type ThemePreference } from "../theme/ThemeProvider";

/* ---------- Buttons ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "text" | "danger" };
export function Button({ variant = "primary", onClick, className = "", ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      className={`btn btn--${variant} ${className}`.trim()}
      onClick={(e) => {
        tap();
        onClick?.(e);
      }}
    />
  );
}

/* ---------- Form field (with password visibility control) ---------- */
type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; large?: boolean; hideLabel?: boolean };
export function Field({ label, error, large, hideLabel, type = "text", ...rest }: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPw = type === "password";
  return (
    <div className={`field ${large ? "field--lg" : ""}`}>
      <label className={hideLabel ? "sr-only" : "field__label"} htmlFor={id}>{label}</label>
      <div className="field__box" data-invalid={error ? "true" : undefined}>
        <input
          id={id}
          className="field__input"
          type={isPw && shown ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          {...rest}
        />
        {isPw && (
          <button type="button" className="field__adorn" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown((s) => !s)}>
            <Icon name={shown ? "eyeOff" : "eye"} size={20} />
          </button>
        )}
      </div>
      {error && <span id={`${id}-err`} className="field__error" role="alert">{error}</span>}
    </div>
  );
}

/* ---------- Header with floating controls ---------- */
export function Header({ title, back = true, bell = true }: { title?: string; back?: boolean; bell?: boolean }) {
  const nav = useNavigate();
  return (
    <header className="header">
      {back && <button className="icon-btn glass" aria-label="Back" onClick={() => nav(-1)}><Icon name="back" size={20} /></button>}
      {title && <h2 className="header__title">{title}</h2>}
      <span className="grow" />
      {bell && <button className="icon-btn glass" aria-label="Notifications" onClick={() => nav("/notifications")}><Icon name="bell" size={20} /></button>}
    </header>
  );
}

/* ---------- Glass surfaces ---------- */
export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`glass card--glass ${className}`.trim()}>{children}</div>;
}
export function BottomSheet({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section className="sheet sheet--inline glass" aria-label={label}>
      <div className="sheet__grab" />
      {children}
    </section>
  );
}

/* ---------- Liquid Glass dock (tabs supplied per role) ---------- */
export interface DockTab { to: string; label: string; icon: IconName; match?: string[] }
export const PASSENGER_TABS: DockTab[] = [
  { to: "/home", label: "Home", icon: "home", match: ["/ride"] },
  { to: "/activity", label: "Activity", icon: "activity" },
  { to: "/wallet", label: "Wallet", icon: "wallet" },
  { to: "/account", label: "Account", icon: "account" },
];
export const DRIVER_TABS: DockTab[] = [
  { to: "/driver", label: "Home", icon: "home" },
  { to: "/driver/trips", label: "Activity", icon: "activity" },
  { to: "/driver/earnings", label: "Wallet", icon: "wallet", match: ["/payout-history"] },
  { to: "/account", label: "Account", icon: "account", match: ["/driver/ratings", "/driver/vehicle"] },
];
/** Index of the tab whose path (or match prefix) is the longest prefix of the current path. */
export function activeTab(tabs: DockTab[], pathname: string) {
  let best = -1, len = -1;
  tabs.forEach((t, i) => {
    for (const p of [t.to, ...(t.match ?? [])]) {
      if ((pathname === p || pathname.startsWith(p + "/")) && p.length > len) { best = i; len = p.length; }
    }
  });
  return best;
}
export function Dock({ tabs = PASSENGER_TABS }: { tabs?: DockTab[] }) {
  const { pathname } = useLocation();
  const active = activeTab(tabs, pathname);
  return (
    <div className="dock-wrap">
      <nav className="dock glass" aria-label="Primary">
        {active >= 0 && <span className="dock__indicator" style={{ transform: `translateX(${active * 100}%)` }} aria-hidden="true" />}
        {tabs.map((t, i) => (
          <Link key={t.to} to={t.to} className="dock__item" aria-current={i === active ? "page" : undefined} onClick={() => tap(6)}>
            <Icon name={t.icon} size={22} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

/* ---------- Switch ---------- */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => { tap(); onChange(!checked); }}>
      <span className="switch__knob" />
    </button>
  );
}

/* ---------- Hero (earnings) card ---------- */
export function HeroCard({ label, amount, sub, flat }: { label: string; amount: string; sub: string; flat?: boolean }) {
  return (
    <div className={`hero ${flat ? "hero--flat" : ""}`}>
      <span className="hero__label">{label}</span>
      <strong className="hero__amount">{amount}</strong>
      <span className="hero__sub">{sub}</span>
    </div>
  );
}

/* ---------- Status / empty / error / loading ---------- */
export const Chip = ({ children }: { children: ReactNode }) => <span className="chip">{children}</span>;
export const Skeleton = ({ h = 16, w = "100%" }: { h?: number; w?: number | string }) => (
  <div className="skeleton" style={{ height: h, width: w }} aria-hidden="true" />
);
export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="state"><span className="state__title">{title}</span>{body && <span>{body}</span>}</div>
  );
}
export function ErrorState({ title, body, onRetry }: { title: string; body?: string; onRetry?: () => void }) {
  return (
    <div className="state" role="alert">
      <span className="state__title">{title}</span>{body && <span>{body}</span>}
      {onRetry && <Button variant="secondary" style={{ width: 160 }} onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/* ---------- Theme control ---------- */
export function ThemeControl() {
  const { preference, setPreference } = useTheme();
  const opts: ThemePreference[] = ["system", "light", "dark"];
  return (
    <div className="segmented" role="group" aria-label="Theme">
      {opts.map((o) => (
        <button key={o} aria-pressed={preference === o} onClick={() => setPreference(o)}>
          {o[0].toUpperCase() + o.slice(1)}
        </button>
      ))}
    </div>
  );
}
