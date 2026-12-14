import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider } from "../auth/AuthContext";
import { WalletProvider } from "../payments/WalletContext";
import { resetSplashForTests } from "../splash/launch";
import { ThemeProvider } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";
import { paymentPrefs } from "../payments/preferences";
import { RideProvider, type CurrentResult, type RideService, type RideSnapshot } from "../rides/service";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

const snap = (over: Partial<RideSnapshot> = {}): RideSnapshot => ({ state: "accepted", driverName: "Dina Driver", pickup: "Westlands, Nairobi", destination: "JKIA Terminal 1A", payment: "mpesa", ...over });
const ok = (ride: RideSnapshot | null): CurrentResult => ({ status: "ok", ride });

function mountAt(path: string, svc: RideService) {
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole="passenger"><WalletProvider><BookingProvider>
      <RideProvider service={svc}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></RideProvider>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}

describe("live tracking with a connected ride service", () => {
  it("shows only what the server says: the real driver, no sample ETA, vehicle or fare", async () => {
    mountAt("/ride/tracking", { current: async () => ok(snap()), last: async () => ok(null) });
    expect(await screen.findByText("Driver on the way")).toBeInTheDocument();
    expect(screen.getByText("Dina Driver")).toBeInTheDocument();
    expect(screen.getByText(/Trip to JKIA Terminal 1A/)).toBeInTheDocument();
    expect(screen.getByText(/Fare isn't set yet/)).toBeInTheDocument();
    expect(screen.queryByText(/Mercy|KDM 234A|4 min away|KES/)).not.toBeInTheDocument();
  });

  it("reflects the stage the server reports", async () => {
    const a = mountAt("/ride/tracking", { current: async () => ok(snap({ state: "arrived" })), last: async () => ok(null) });
    expect(await screen.findByText("Your driver has arrived")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel ride" })).toBeInTheDocument();
    a.unmount();
    mountAt("/ride/tracking", { current: async () => ok(snap({ state: "in_progress" })), last: async () => ok(null) });
    expect(await screen.findByText("Trip in progress")).toBeInTheDocument();
    // The server refuses cancellation once the trip has started, so the app doesn't offer it.
    expect(screen.queryByRole("link", { name: "Cancel ride" })).not.toBeInTheDocument();
  });

  it("says so when there is no ride, instead of showing a sample one", async () => {
    mountAt("/ride/tracking", { current: async () => ok(null), last: async () => ok(null) });
    expect(await screen.findByText("No ride in progress")).toBeInTheDocument();
    expect(screen.queryByText("Dina Driver")).not.toBeInTheDocument();
  });

  it("shows the server error rather than a made-up ride", async () => {
    mountAt("/ride/tracking", { current: async () => ({ status: "failed", message: "Can't reach the server." }), last: async () => ok(null) });
    expect(await screen.findByText("Couldn't load your ride")).toBeInTheDocument();
  });

  it("moves to the trip-complete screen only when the server says the ride completed", async () => {
    let calls = 0;
    mountAt("/ride/tracking", {
      current: async () => ok(calls++ === 0 ? snap({ state: "in_progress" }) : null),
      last: async () => ok(snap({ state: "completed" })),
    });
    expect(await screen.findByText("Trip in progress")).toBeInTheDocument();
    expect(await screen.findByText("Payment isn't connected yet, so nothing was charged.", {}, { timeout: 6000 })).toBeInTheDocument();
    expect(screen.getByText("Not set yet")).toBeInTheDocument();
  }, 15000);

  it("goes home, not to a success screen, when the ride ended by cancellation", async () => {
    let calls = 0;
    mountAt("/ride/tracking", {
      current: async () => ok(calls++ === 0 ? snap() : null),
      last: async () => ok(snap({ state: "cancelled" })),
    });
    expect(await screen.findByText("Driver on the way")).toBeInTheDocument();
    await vi_waitForGone("Driver on the way");
    expect(screen.queryByText("Payment isn't connected yet, so nothing was charged.")).not.toBeInTheDocument();
  }, 15000);
});

async function vi_waitForGone(text: string) {
  const { waitFor } = await import("@testing-library/react");
  await waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument(), { timeout: 6000 });
}

describe("trip complete with a connected ride service", () => {
  it("shows the recorded trip and never a sample fare, distance or time", async () => {
    mountAt("/ride/complete", { last: async () => ok(snap({ state: "completed" })) });
    expect(await screen.findByText("Dina Driver")).toBeInTheDocument();
    expect(screen.getByText("M-Pesa")).toBeInTheDocument();
    expect(screen.getByText("Not set yet")).toBeInTheDocument();
    expect(screen.queryByText(/12\.8 km|26 min|KES/)).not.toBeInTheDocument();
  });
  it("doesn't call an unfinished ride complete", async () => {
    mountAt("/ride/complete", { last: async () => ok(snap({ state: "in_progress" })) });
    expect(await screen.findByText("This trip isn't complete")).toBeInTheDocument();
    expect(screen.queryByText("Not set yet")).not.toBeInTheDocument();
  });
});
