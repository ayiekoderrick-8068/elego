import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
import { DriverProvider, type DriverRide, type DriverService } from "../driver/service";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

const ride = (over: Partial<DriverRide> = {}): DriverRide => ({ id: "r1", status: "searching", pickup: "Westlands, Nairobi", destination: "JKIA Terminal 1A", rideType: "electric", payment: "mpesa", ...over });
const ok = <T,>(data: T) => ({ status: "ok" as const, data });

function mountLive(path: string, svc: Partial<DriverService>) {
  const full: DriverService = {
    requests: async () => ok([]),
    current: async () => ok(null),
    accept: async () => ok(ride({ status: "accepted" })),
    advance: async (_id, to) => ok(ride({ status: to })),
    ...svc,
  };
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole="driver"><WalletProvider><BookingProvider>
      <DriverProvider service={full}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></DriverProvider>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}

describe("driver dashboard with dispatch connected", () => {
  it("shows real requests instead of the sample one, and an honest empty state", async () => {
    mountLive("/driver", { requests: async () => ok([ride()]) });
    expect(await screen.findByText(/Westlands, Nairobi → JKIA Terminal 1A/)).toBeInTheDocument();
    expect(screen.queryByText(/Mercy|Brian|Westlands → /)).not.toBeInTheDocument();
  });
  it("says there are no requests when the server has none", async () => {
    mountLive("/driver", {});
    expect(await screen.findByText(/No requests right now/)).toBeInTheDocument();
    expect(screen.queryByText("New ride request")).not.toBeInTheDocument();
  });
  it("shows the server error rather than inventing a request", async () => {
    mountLive("/driver", { requests: async () => ({ status: "failed", message: "Can't reach the server." }) });
    expect(await screen.findByText("Couldn't load requests")).toBeInTheDocument();
  });
  it("offers to resume a ride already in progress", async () => {
    mountLive("/driver", { current: async () => ok(ride({ status: "in_progress" })) });
    expect(await screen.findByRole("button", { name: "Resume ride" })).toBeInTheDocument();
  });
  it("offline hides requests", async () => {
    mountLive("/driver", { requests: async () => ok([ride()]) });
    await screen.findByText(/Westlands, Nairobi/);
    fireEvent.click(screen.getByRole("switch", { name: "Online status" }));
    expect(await screen.findByText(/Go online to receive ride requests/)).toBeInTheDocument();
  });
});

describe("accepting a request", () => {
  it("never invents a fare, and moves to pickup only after the server accepts", async () => {
    const accept = vi.fn(async (_id: string) => ok(ride({ status: "accepted" })));
    mountLive("/driver/request?id=r1", { requests: async () => ok([ride()]), accept, current: async () => ok(ride({ status: "accepted" })) });
    expect(await screen.findByText("Fare isn't set yet")).toBeInTheDocument();
    expect(screen.queryByText(/KES|Ksh/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept ride" }));
    expect(await screen.findByRole("heading", { name: "Head to pickup" })).toBeInTheDocument();
    expect(accept).toHaveBeenCalledWith("r1");
  });
  it("stays put and shows the reason when someone else got it first", async () => {
    mountLive("/driver/request?id=r1", {
      requests: async () => ok([ride()]),
      accept: async () => ({ status: "failed", message: "This request is no longer available." }),
    });
    fireEvent.click(await screen.findByRole("button", { name: "Accept ride" }));
    expect(await screen.findByText("This request is no longer available.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Head to pickup" })).not.toBeInTheDocument();
  });
  it("says so when the request has gone", async () => {
    mountLive("/driver/request?id=gone", { requests: async () => ok([ride()]) });
    expect(await screen.findByText("Request no longer available")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept ride" })).not.toBeInTheDocument();
  });
});

describe("running the trip", () => {
  it("I've arrived is recorded by the server, then the trip can be started and completed", async () => {
    let current = ride({ status: "accepted" });
    const advance = vi.fn(async (_id: string, to: "arrived" | "in_progress" | "completed") => { current = { ...current, status: to }; return ok(current); });
    mountLive("/driver/pickup", { current: async () => ok(current), advance });
    fireEvent.click(await screen.findByRole("button", { name: "I've arrived" }));
    expect(await screen.findByRole("button", { name: "Start trip" })).toBeInTheDocument();
    expect(advance).toHaveBeenCalledWith("r1", "arrived");
    fireEvent.click(screen.getByRole("button", { name: "Start trip" }));
    fireEvent.click(await screen.findByRole("button", { name: "Complete ride" }));
    expect(await screen.findByText("Driver dashboard")).toBeInTheDocument();
    expect(advance).toHaveBeenLastCalledWith("r1", "completed");
  });
  it("doesn't move on when the server refuses a step", async () => {
    mountLive("/driver/pickup", {
      current: async () => ok(ride({ status: "accepted" })),
      advance: async () => ({ status: "failed", message: "That step isn't available for this ride." }),
    });
    fireEvent.click(await screen.findByRole("button", { name: "I've arrived" }));
    expect(await screen.findByText("That step isn't available for this ride.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start trip" })).not.toBeInTheDocument();
  });
  it("shows an empty state when there is no ride", async () => {
    mountLive("/driver/active", {});
    expect(await screen.findByText("No active ride")).toBeInTheDocument();
  });
});

describe("without a dispatch service", () => {
  it("keeps the labelled sample flow and never calls a server", () => {
    render(
      <ThemeProvider><ToastProvider><AuthProvider initialRole="driver"><WalletProvider><BookingProvider>
        <MemoryRouter initialEntries={["/driver/request"]}><App /></MemoryRouter>
      </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
    );
    expect(screen.getByRole("heading", { name: "New ride request" })).toBeInTheDocument();
    expect(screen.queryByText("Fare isn't set yet")).not.toBeInTheDocument();
  });
});
