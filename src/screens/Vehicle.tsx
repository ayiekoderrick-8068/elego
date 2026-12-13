import { Link } from "react-router-dom";
import { SAMPLE_VEHICLE, SAMPLE_VEHICLE_DOCS, type SampleVehicleDoc } from "../demo/sample";
import { Dock, DRIVER_TABS, GlassCard, Header } from "../ui/components";
import { Icon } from "../ui/Icon";
import { KeyValueCard } from "../ui/ride";

const SOON = 30; // days: documents expiring within this window are flagged

export type DocState = "valid" | "soon" | "expired";
export const docState = (daysLeft: number): DocState => (daysLeft < 0 ? "expired" : daysLeft <= SOON ? "soon" : "valid");
const CHIP: Record<DocState, [string, string]> = { valid: ["chip--paid", "Valid"], soon: ["chip--pending", "Expiring soon"], expired: ["chip--failed", "Expired"] };
const expiry = (d: number) => (d < 0 ? `Expired ${-d} ${-d === 1 ? "day" : "days"} ago` : d === 0 ? "Expires today" : `Expires in ${d} ${d === 1 ? "day" : "days"}`);

/* Driver vehicle details. Sample data (DEMO): no vehicle or compliance service exists, so nothing here is editable or verified.
   Route is driver-gated (UI only). */
export function DriverVehicle() {
  const docs: SampleVehicleDoc[] = SAMPLE_VEHICLE_DOCS;
  const attention = docs.filter((d) => docState(d.daysLeft) !== "valid");
  return (
    <>
      <main className="screen screen--with-dock">
        <Header title="Vehicle" bell={false} />
        <h1 className="screen__title" style={{ marginTop: 20 }}>Your vehicle</h1>
        <p className="screen__sub">The car you drive with Elego. <span>Sample data — vehicle records aren't connected yet.</span></p>
        <div style={{ marginTop: 20 }}><GlassCard className="">
          <div className="row">
            <span className="item__icon"><Icon name="car" size={22} /></span>
            <div className="row__main">
              <p className="row__title" style={{ fontSize: 18 }}>{SAMPLE_VEHICLE.type} · {SAMPLE_VEHICLE.plate}</p>
              <p className="row__sub">{SAMPLE_VEHICLE.colour} · {SAMPLE_VEHICLE.seats} passenger seats</p>
            </div>
          </div>
        </GlassCard></div>
        <h2 className="section" style={{ fontSize: 15, margin: "26px 0 12px" }}>Details</h2>
        <KeyValueCard rows={[["Type", SAMPLE_VEHICLE.type], ["Number plate", SAMPLE_VEHICLE.plate], ["Colour", SAMPLE_VEHICLE.colour], ["Passenger seats", String(SAMPLE_VEHICLE.seats)]]} />
        <h2 className="section" style={{ fontSize: 15, margin: "26px 0 12px" }}>Documents</h2>
        {attention.length > 0 && (
          <p className="note-text" role="status" style={{ marginBottom: 12 }}>
            {attention.length === 1 ? "1 document needs" : `${attention.length} documents need`} attention: {attention.map((d) => d.name).join(", ")}.
          </p>
        )}
        <ul className="docs" aria-label="Vehicle documents">
          {docs.map((d) => {
            const st = docState(d.daysLeft);
            return (
              <li key={d.id} className="docs__item" aria-label={`${d.name}, ${CHIP[st][1]}, ${expiry(d.daysLeft)}`}>
                <span className="row__main"><span className="row__title">{d.name}</span><span className="row__sub">{expiry(d.daysLeft)}</span></span>
                <span className={`chip ${CHIP[st][0]}`}>{CHIP[st][1]}</span>
              </li>
            );
          })}
        </ul>
        <p className="note-text" style={{ marginTop: 16 }}>Documents can't be uploaded or verified in the app yet, and these statuses are not an official compliance check.</p>
        <p className="link-row" style={{ marginTop: 14 }}><Link to="/help">Contact support to update vehicle details</Link></p>
      </main>
      <Dock tabs={DRIVER_TABS} />
    </>
  );
}
