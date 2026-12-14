import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, type Role } from "../auth/AuthContext";
import { WalletProvider } from "../payments/WalletContext";
import { resetSplashForTests } from "../splash/launch";
import { ThemeProvider } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";
import { paymentPrefs } from "../payments/preferences";
import { RideProvider, type HistoryResult, type RideService, type TripRecord } from "../rides/service";
import { DriverProvider, type DriverService } from "../driver/service";
import { dayBucket, daysAgo, whenLabel } from "../lib/tripTime";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

const now = Date.now();
const trip = (over: Partial<TripRecord> = {}): TripRecord => ({
  id: "t1", status: "completed", pickup: "Westlands, Nairobi", destination: "JKIA Terminal 1A", payment: "mpesa",
  driverName: "Dina Driver", finishedAt: now - 60_000, ...over,
});
const ok = (trips: TripRecord[]): HistoryResult => ({ status: "ok", trips });

function mountAs(role: Role, path: string, rides?: RideService, driver?: DriverService) {
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><WalletProvider><BookingProvider>
      <RideProvider service={rides ?? {}}><DriverProvider service={driver ?? {}}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></DriverProvider></RideProvider>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}

describe("trip time helpers", () => {
  const noon = new Date(2026, 5, 15, 12, 0).getTime();
  it("buckets by calendar day in local time", () => {
    expect(dayBucket(new Date(2026, 5, 15, 0, 5).getTime(), noon)).toBe("Today");
    expect(dayBucket(new Date(2026, 5, 14, 23, 50).getTime(), noon)).toBe("Yesterday");
    expect(dayBucket(new Date(2026, 5, 10, 9, 0).getTime(), noon)).toBe("Earlier");
    expect(daysAgo(new Date(2026, 5, 12, 9, 0).getTime(), noon)).toBe(3);
    expect(whenLabel(new Date(2026, 5, 15, 7, 30).getTime(), noon)).toBe("Today · 07:30");
    expect(whenLabel(new Date(2026, 5, 14, 15, 3).getTime(), noon)).toBe("Yesterday · 15:03");
  });
});

describe("passenger activity with a connected ride service", () => {
  it("lists the server's trips and no sample trips or fares", async () => {
    mountAs("passenger", "/activity", { history: async () => ok([trip(), trip({ id: "t2", status: "cancelled", pickup: "Kencom", destination: "Westlands", driverName: undefined })]) });
    expect(await screen.findByText(/Westlands, Nairobi → JKIA Terminal 1A/)).toBeInTheDocument();
    expect(screen.getByText("2 trips")).toBeInTheDocument();
    expect(screen.queryByText(/Sample data/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sarit Centre|KES|Ksh/)).not.toBeInTheDocument();
  });
  it("filters apply to the real trips", async () => {
    mountAs("passenger", "/activity", { history: async () => ok([trip(), trip({ id: "t2", status: "cancelled" })]) });
    await screen.findByText("2 trips");
    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(screen.getByText("1 trip")).toBeInTheDocument();
  });
  it("has an honest empty state", async () => {
    mountAs("passenger", "/activity", { history: async () => ok([]) });
    expect(await screen.findByText("No trips yet")).toBeInTheDocument();
    expect(screen.queryByText(/Sarit Centre/)).not.toBeInTheDocument();
  });
  it("shows the server error instead of sample trips", async () => {
    mountAs("passenger", "/activity", { history: async () => ({ status: "failed", message: "Can't reach the server." }) });
    expect(await screen.findByText("Couldn't load your trips")).toBeInTheDocument();
    expect(screen.queryByText(/Sarit Centre/)).not.toBeInTheDocument();
  });
  it("still shows the labelled sample list when no service is connected", () => {
    mountAs("passenger", "/activity");
    expect(screen.getByText(/Sample data/)).toBeInTheDocument();
  });
});

describe("passenger receipt with a connected ride service", () => {
  it("shows only what was recorded: no sample distance, vehicle or fare", async () => {
    mountAs("passenger", "/receipt/t1", { history: async () => ok([trip()]) });
    expect(await screen.findByText("Dina Driver")).toBeInTheDocument();
    expect(screen.getByText("M-Pesa")).toBeInTheDocument();
    expect(screen.getByText("Not set yet")).toBeInTheDocument();
    expect(screen.queryByText(/12\.8 km|KDM 234A|Mercy|KES/)).not.toBeInTheDocument();
  });
  it("says so for a trip that doesn't exist", async () => {
    mountAs("passenger", "/receipt/nope", { history: async () => ok([trip()]) });
    expect(await screen.findByText("Receipt not found")).toBeInTheDocument();
  });
  it("a cancelled trip shows no charge and no driver or payment", async () => {
    mountAs("passenger", "/receipt/t9", { history: async () => ok([trip({ id: "t9", status: "cancelled" })]) });
    expect(await screen.findByText("No charge")).toBeInTheDocument();
    expect(screen.queryByText("Payment method")).not.toBeInTheDocument();
  });
  it("/receipt with no id shows the latest finished trip, not the sample booking", async () => {
    mountAs("passenger", "/receipt", { history: async () => ok([trip({ destination: "Karen" })]) });
    expect(await screen.findByText("Karen")).toBeInTheDocument();
    expect(screen.queryByText(/Mercy|KDM 234A/)).not.toBeInTheDocument();
  });
});

describe("driver trips with a connected service", () => {
  const driverSvc = (trips: TripRecord[]): DriverService => ({ history: async () => ok(trips) });
  it("lists the rides the driver drove, rider first name only, no earnings", async () => {
    mountAs("driver", "/driver/trips", undefined, driverSvc([trip({ riderName: "Amina" }), trip({ id: "t2", status: "cancelled", riderName: "Brian" })]));
    expect(await screen.findByText(/Amina/)).toBeInTheDocument();
    expect(screen.getByText(/2 trips · 1 completed/)).toBeInTheDocument();
    expect(screen.queryByText(/KES|Earned|Sample data/)).not.toBeInTheDocument();
  });
  it("the status filter works on real trips", async () => {
    mountAs("driver", "/driver/trips", undefined, driverSvc([trip({ riderName: "Amina" }), trip({ id: "t2", status: "cancelled", riderName: "Brian" })]));
    await screen.findByText(/Amina/);
    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(screen.getByText(/1 trip · 0 completed/)).toBeInTheDocument();
    expect(screen.queryByText(/Amina/)).not.toBeInTheDocument();
  });
  it("has an empty state and an error state", async () => {
    const a = mountAs("driver", "/driver/trips", undefined, driverSvc([]));
    expect(await screen.findByText("No trips yet")).toBeInTheDocument();
    a.unmount();
    mountAs("driver", "/driver/trips", undefined, { history: async () => ({ status: "failed", message: "Can't reach the server." }) });
    expect(await screen.findByText("Couldn't load your trips")).toBeInTheDocument();
  });
  it("trip detail shows recorded details, never a sample distance, time or reference", async () => {
    mountAs("driver", "/driver/trips/t1", undefined, driverSvc([trip({ riderName: "Amina" })]));
    expect(await screen.findByText("Amina")).toBeInTheDocument();
    expect(screen.getByText("Not set yet")).toBeInTheDocument();
    expect(screen.queryByText(/SAMPLE-|\d+(\.\d+)? km|\d+ min/)).not.toBeInTheDocument();
  });
  it("trip detail says so for an unknown trip", async () => {
    mountAs("driver", "/driver/trips/zzz", undefined, driverSvc([trip()]));
    expect(await screen.findByText("Trip not found")).toBeInTheDocument();
  });
});
