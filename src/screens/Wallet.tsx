import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SAMPLE_RECENT_TX, SAMPLE_TX, kes, signed, type SampleTx } from "../demo/sample";
import { useWallet } from "../payments/WalletContext";
import { formatPhone } from "../lib/phone";
import { paymentPrefs } from "../payments/preferences";
import { isKenyanMobile, parseAmount, validateAmount, type PayKind, type PayMethod } from "../payments/service";
import { Button, Dock, EmptyState, Field, Header } from "../ui/components";
import { Icon, type IconName } from "../ui/Icon";
import { KeyValueCard, PaymentOption, SuccessCard } from "../ui/ride";

const txIcon = (k: SampleTx["kind"]): IconName => (k === "ride" ? "car" : k === "wallet" ? "wallet" : "phone");
const METHOD_NAME: Record<PayMethod, string> = { mpesa: "M-Pesa", bank: "Bank transfer", card: "Debit / credit card" };

function TxRow({ tx, green }: { tx: SampleTx; green?: boolean }) {
  return (
    <div className="txrow">
      <span className="item__icon"><Icon name={txIcon(tx.kind)} size={20} /></span>
      <span className="row__main"><span className="row__title">{tx.title}</span><span className="row__sub">{tx.sub}</span></span>
      <span className={`txrow__amt ${green ? "txrow__amt--green" : ""}`}>{signed(tx.amount)}</span>
    </div>
  );
}

/* 24 Digital wallet. Balance and transactions are sample data until a wallet API exists. */
export function WalletHome() {
  const { balance } = useWallet();
  const tile = (to: string, icon: IconName, label: string) => (
    <Link to={to} className="tile glass"><Icon name={icon} size={24} />{label}</Link>
  );
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Wallet" />
        <div className="wallet-card" style={{ marginTop: 22 }}>
          <div className="wallet-card__strip"><span>Available balance</span><Icon name="wallet" size={20} /></div>
          <strong className="wallet-card__amount">{kes(balance)}</strong>
          <span className="wallet-card__meta">Elego wallet · KES</span>
          <span className="wallet-card__note">Secure payments</span>
        </div>
        <div className="tiles" style={{ marginTop: 20 }}>
          {tile("/wallet/deposit", "plus", "Deposit")}
          {tile("/wallet/withdraw", "wallet", "Withdraw")}
          {tile("/wallet/history", "activity", "History")}
        </div>
        <h2 className="section" style={{ fontSize: 19, margin: "34px 0 14px" }}>Recent transactions</h2>
        <div className="stack" style={{ gap: 11 }}>{SAMPLE_RECENT_TX.map((t) => <TxRow key={t.id} tx={t} />)}</div>
      </main>
      <Dock />
    </>
  );
}

/* Shared amount + method form for deposit (25) and withdrawal (26). */
function MoveMoney({ kind }: { kind: PayKind }) {
  const nav = useNavigate();
  const { balance, setDraft } = useWallet();
  const dep = kind === "deposit";
  const [method, setMethod] = useState<PayMethod>("mpesa");
  const [raw, setRaw] = useState(dep ? "500" : "");
  const [touched, setTouched] = useState(false);
  const amount = parseAmount(raw);
  const err = touched ? validateAmount(kind, amount, balance) : null;
  const methods: { id: PayMethod; icon: IconName; title: string; sub: string }[] = dep
    ? [
        { id: "mpesa", icon: "phone", title: "M-Pesa", sub: "Fast mobile money" },
        { id: "bank", icon: "wallet", title: "Bank transfer", sub: "Manual deposit" },
        { id: "card", icon: "card", title: "Debit / credit card", sub: "Visa or Mastercard" },
      ]
    : [
        { id: "mpesa", icon: "phone", title: "M-Pesa", sub: "Mobile money withdrawal" },
        { id: "bank", icon: "wallet", title: "Bank transfer", sub: "Withdraw to bank" },
      ];
  const go = () => {
    setTouched(true);
    if (validateAmount(kind, amount, balance)) return;
    setDraft({ kind, method, amount });
    nav("/wallet/confirm");
  };
  return (
    <>
      <main className="screen screen--dock-tight" style={{ ["--gap" as string]: dep ? "4px" : "20px" }}>
        <Header title={dep ? "Add money" : "Withdraw"} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>{dep ? "Top up wallet" : "Withdraw funds"}</h1>
        <p className="screen__sub">{dep ? "Choose a secure payment method." : "Send available funds to your account."}</p>
        {dep && <h2 className="section" style={{ fontSize: 15, margin: "32px 0 12px" }}>Payment method</h2>}
        <div className="stack" style={{ gap: 13, marginTop: dep ? 0 : 24 }}>
          {methods.map((m) => <PaymentOption key={m.id} lean label={!dep} icon={m.icon} title={m.title} sub={m.sub} selected={method === m.id} onClick={() => setMethod(m.id)} />)}
        </div>
        <div style={{ marginTop: 24 }}>
          <Field large label={dep ? "Amount (KES)" : "Withdrawal amount (KES)"} inputMode="numeric" placeholder={dep ? "500" : "1,000"}
            value={raw} onChange={(e) => setRaw(e.target.value)} onBlur={() => setTouched(true)} error={err ?? undefined} />
        </div>
        {dep ? (
          <div className="pills" style={{ marginTop: 14 }}>
            {[200, 500, 1000].map((n) => (
              <button key={n} className="pill" aria-pressed={amount === n} onClick={() => { setRaw(String(n)); setTouched(true); }}>{n.toLocaleString("en-KE")}</button>
            ))}
          </div>
        ) : (
          <div style={{ marginTop: 14 }}><KeyValueCard rows={[["Available", kes(balance)], ["Amount", amount ? kes(amount) : "—"]]} /></div>
        )}
        <div className="grow" />
        <div style={{ padding: "20px 0 4px" }}>
          <Button onClick={go}>{dep ? `Continue${amount ? ` · ${kes(amount)}` : ""}` : "Review withdrawal"}</Button>
          {dep && <p className="hint">Payments are securely processed</p>}
        </div>
      </main>
      <Dock />
    </>
  );
}
export const Deposit = () => <MoveMoney kind="deposit" />;
export const Withdraw = () => <MoveMoney kind="withdraw" />;

/* 27 Payment confirmation. Submits to the payment service; success only if the provider confirms. */
export function ConfirmTransaction() {
  const nav = useNavigate();
  const { draft, service, setConfirmed } = useWallet();
  const [phone, setPhone] = useState(() => formatPhone(paymentPrefs.get().numbers[0]?.phone ?? ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneErr, setPhoneErr] = useState<string | undefined>();
  if (!draft) return <main className="screen"><Header title="Review payment" /><EmptyState title="Nothing to confirm" body="Start a deposit or withdrawal first." /></main>;
  const needsPhone = draft.method === "mpesa";

  async function confirm() {
    if (!draft) return;
    setError(null);
    if (needsPhone && !isKenyanMobile(phone)) { setPhoneErr("Enter a valid Safaricom number, e.g. 0712 345 678"); return; }
    setPhoneErr(undefined);
    setBusy(true);
    try {
      const res = await service.submit({ ...draft, phone: needsPhone ? phone : undefined });
      if (res.status === "confirmed") { setConfirmed(res.payment); nav("/wallet/success"); }
      else setError(res.message);
    } catch {
      setError("Something went wrong. No money was moved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="screen">
      <Header title="Review payment" />
      <h1 className="screen__title" style={{ marginTop: 20 }}>Confirm transaction</h1>
      <p className="screen__sub">Review details before continuing.</p>
      <div style={{ marginTop: 46 }}>
        <KeyValueCard rows={[["Method", METHOD_NAME[draft.method]], ["Amount", kes(draft.amount)], ["Fee", "KES 0"], ["Total", kes(draft.amount)]]} />
      </div>
      {needsPhone && (
        <div style={{ marginTop: 26 }}>
          <Field large label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" placeholder="+254 7XX XXX XXX" value={phone} onChange={(e) => setPhone(e.target.value)} error={phoneErr} />
          <p className="note-text" style={{ marginTop: 16 }}>Confirm the request using your M-Pesa PIN on your phone.</p>
        </div>
      )}
      {error && <p className="field__error" role="alert" style={{ marginTop: 16, fontSize: 13 }}>{error}</p>}
      <div className="grow" />
      <div className="cta cta--mid"><Button disabled={busy} onClick={confirm}>{busy ? "Waiting for confirmation…" : "Confirm transaction"}</Button></div>
    </main>
  );
}

/* 28 Payment success — only for a provider-confirmed payment. `?demo=1` shows the Figma sample in dev builds. */
export function PaymentSuccess() {
  const nav = useNavigate();
  const { confirmed } = useWallet();
  const [q] = useSearchParams();
  const demo = import.meta.env.DEV && q.get("demo") === "1";
  const p = confirmed ?? (demo ? { reference: "Sample transaction", kind: "deposit" as PayKind, method: "mpesa" as PayMethod, amount: 500 } : null);
  if (!p) return <main className="screen"><Header title="Payment" /><EmptyState title="No confirmed payment" body="A payment appears here only after the provider confirms it." /></main>;
  return (
    <main className="screen">
      <Header title="Payment" />
      <div style={{ marginTop: 64 }}><SuccessCard title="Transaction successful" sub={p.kind === "deposit" ? "Your wallet has been updated." : "Your withdrawal is on its way."} /></div>
      <p className="big-amount" style={{ marginTop: 34 }}>{kes(p.amount)}</p>
      <p className="screen__sub" style={{ textAlign: "center", marginTop: 10 }}>{METHOD_NAME[p.method].replace(" transfer", "")} {p.kind}</p>
      <div style={{ marginTop: 36 }}><KeyValueCard rows={[["Status", "Successful"], ["Reference", p.reference]]} /></div>
      <div className="grow" />
      <div className="cta cta--high"><Button onClick={() => nav("/wallet")}>Back to wallet</Button></div>
    </main>
  );
}

/* 29 Payment history */
export function PaymentHistory() {
  const [filter, setFilter] = useState<"all" | "deposits" | "withdrawals">("all");
  const list = SAMPLE_TX.filter((t) => filter === "all" || (filter === "deposits" ? t.amount > 0 : t.amount < 0 && t.kind === "withdraw"));
  const days = (["Today", "Yesterday"] as const).filter((d) => list.some((t) => t.day === d));
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Transactions" />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Payment history</h1>
        <p className="screen__sub">All your wallet activity in one place.</p>
        <div className="pills" style={{ marginTop: 28 }} role="group" aria-label="Filter">
          {(["all", "deposits", "withdrawals"] as const).map((f) => (
            <button key={f} className="pill" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        {days.map((d) => (
          <section key={d}>
            <h2 className="day">{d}</h2>
            <div className="stack" style={{ gap: 11 }}>{list.filter((t) => t.day === d).map((t) => <TxRow key={t.id} tx={t} green />)}</div>
          </section>
        ))}
        {!days.length && <EmptyState title="No transactions" body="Nothing matches this filter yet." />}
      </main>
      <Dock />
    </>
  );
}
