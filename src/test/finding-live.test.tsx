import { render, screen } from "@testing-library/react";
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
import { RideProvider, type RideRequest, type RideService } from "../rides/service";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

const mountLive = (svc: RideService) =>
  render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole="passenger"><WalletProvider><BookingProvider>
      <RideProvider service={svc}><MemoryRouter initialEntries={["/finding-driver"]}><App /></MemoryRouter></RideProvider>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );

describe("finding driver with a connected ride service", () => {
  it("sends the real request once and keeps searching until the server says a driver accepted", async () => {
    const request = vi.fn(async (_r: RideRequest) => ({ status: "ok" as const, ride: { state: "searching" as const } }));
    const current = vi.fn(async () => ({ status: "ok" as const, ride: { state: "searching" as const } }));
    mountLive({ request, current });
    await vi.waitFor(() => expect(current).toHaveBeenCalled());
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toMatchObject({ rideType: "electric" });
    expect(screen.queryByText("Driver found")).not.toBeInTheDocument();
    expect(screen.getByText("Finding your driver")).toBeInTheDocument();
  });

  it("shows the driver only when the server reports one", async () => {
    mountLive({
      request: async () => ({ status: "ok", ride: { state: "searching" } }),
      current: async () => ({ status: "ok", ride: { state: "accepted", driverName: "Dina Driver" } }),
    });
    expect(await screen.findByText("Driver found")).toBeInTheDocument();
    expect(screen.getByText(/Dina Driver accepted your request/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Track ride" })).toBeInTheDocument();
  });

  it("shows the server error instead of pretending, when the request fails", async () => {
    mountLive({
      request: async () => ({ status: "failed", message: "Can't reach the server." }),
      current: async () => ({ status: "ok", ride: null }),
    });
    expect(await screen.findByText("Couldn't request a ride")).toBeInTheDocument();
    expect(screen.getByText("Can't reach the server.")).toBeInTheDocument();
    expect(screen.queryByText("Driver found")).not.toBeInTheDocument();
  });

  it("without a ride service nothing is requested and no match is ever shown", () => {
    mountLive({});
    expect(screen.getByText("Finding your driver")).toBeInTheDocument();
    expect(screen.queryByText("Driver found")).not.toBeInTheDocument();
  });
});
