import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
import { RideProvider, type CurrentResult, type RateRequest, type RideService, type RideSnapshot } from "../rides/service";
import { DriverProvider, type DriverService, type RatingsData } from "../driver/service";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

const snap = (over: Partial<RideSnapshot> = {}): RideSnapshot => ({ id: "r1", state: "completed", driverName: "Dina Driver", pickup: "Westlands", destination: "JKIA", payment: "mpesa", rating: null, ...over });
const ok = (ride: RideSnapshot | null): CurrentResult => ({ status: "ok", ride });

function mountAs(role: Role, path: string, rides?: RideService, driver?: DriverService) {
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><WalletProvider><BookingProvider>
      <RideProvider service={rides ?? {}}><DriverProvider service={driver ?? {}}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></DriverProvider></RideProvider>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}
const live = (rate: RideService["rate"], last: RideService["last"] = async () => ok(snap())): RideService => ({ last, rate });

describe("rating a trip with a connected ride service", () => {
  it("shows the real driver, preselects nothing, and needs a star before submitting", async () => {
    mountAs("passenger", "/ride/rate", live(async () => ({ status: "ok" })));
    expect(await screen.findByText("Dina Driver")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit review" })).toBeDisabled();
    expect(screen.getAllByRole("radio").every((r) => r.getAttribute("aria-checked") === "false")).toBe(true);
    expect(screen.queryByText("Mercy Wanjiku")).not.toBeInTheDocument();
  });

  it("sends exactly what the rider chose and only thanks them after the server confirms", async () => {
    const rate = vi.fn(async (_r: RateRequest) => ({ status: "ok" as const }));
    mountAs("passenger", "/ride/rate", live(rate));
    await screen.findByText("Dina Driver");
    fireEvent.click(screen.getByRole("radio", { name: "4 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Clean vehicle" }));
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: " Nice " } });
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
    await waitFor(() => expect(rate).toHaveBeenCalledTimes(1));
    expect(rate).toHaveBeenCalledWith({ rideId: "r1", stars: 4, tags: ["Clean vehicle"], comment: "Nice" });
    expect(await screen.findByText("Thanks for your feedback.")).toBeInTheDocument();
  });

  it("shows the server's reason and doesn't say it was saved when the save fails", async () => {
    mountAs("passenger", "/ride/rate", live(async () => ({ status: "failed", message: "You've already rated this trip." })));
    await screen.findByText("Dina Driver");
    fireEvent.click(screen.getByRole("radio", { name: "5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
    expect(await screen.findByText("You've already rated this trip.")).toBeInTheDocument();
    expect(screen.queryByText("Thanks for your feedback.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit review" })).toBeInTheDocument();
  });

  it("doesn't offer a second review for a trip already rated, or a trip that isn't finished", async () => {
    const a = mountAs("passenger", "/ride/rate", live(async () => ({ status: "ok" }), async () => ok(snap({ rating: 4 }))));
    expect(await screen.findByText("Already reviewed")).toBeInTheDocument();
    expect(screen.getByText(/You rated this trip 4 stars/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit review" })).not.toBeInTheDocument();
    a.unmount();
    mountAs("passenger", "/ride/rate", live(async () => ({ status: "ok" }), async () => ok(snap({ state: "in_progress" }))));
    expect(await screen.findByText("Nothing to rate yet")).toBeInTheDocument();
  });

  it("trip complete offers the review only while it can still be given", async () => {
    const a = mountAs("passenger", "/ride/complete", live(async () => ({ status: "ok" })));
    expect(await screen.findByRole("button", { name: "Rate your driver" })).toBeInTheDocument();
    a.unmount();
    mountAs("passenger", "/ride/complete", live(async () => ({ status: "ok" }), async () => ok(snap({ rating: 5 }))));
    await screen.findByText("Dina Driver");
    expect(screen.queryByRole("button", { name: "Rate your driver" })).not.toBeInTheDocument();
  });

  it("without a ride service the labelled sample flow stays and nothing is saved", () => {
    mountAs("passenger", "/ride/rate");
    expect(screen.getByRole("heading", { name: "How was your ride?" })).toBeInTheDocument();
  });
});

const data = (over: Partial<RatingsData> = {}): RatingsData => ({
  count: 3, average: 4.3, counts: { 1: 0, 2: 0, 3: 1, 4: 0, 5: 2 },
  reviews: [
    { id: "a", stars: 5, comment: "Lovely ride", tags: ["Smooth ride"], createdAt: Date.now() - 1000, rider: "Amina" },
    { id: "b", stars: 5, comment: null, tags: [], createdAt: Date.now() - 2000, rider: "Brian" },
    { id: "c", stars: 3, comment: "A bit late", tags: [], createdAt: Date.now() - 3000, rider: "Cynthia" },
  ], ...over,
});

describe("driver ratings with a connected service", () => {
  it("shows the real summary and reviews, not the sample ones", async () => {
    mountAs("driver", "/driver/ratings", undefined, { ratings: async () => ({ status: "ok", data: data() }) });
    expect(await screen.findByText("Lovely ride")).toBeInTheDocument();
    expect(screen.getByText("4.3")).toBeInTheDocument();
    expect(screen.getByText("3 ratings")).toBeInTheDocument();
    expect(screen.queryByText(/Sample data/)).not.toBeInTheDocument();
    expect(screen.queryByText(/136 ratings|Smooth, quiet ride/)).not.toBeInTheDocument();
  });
  it("filters the real reviews", async () => {
    mountAs("driver", "/driver/ratings", undefined, { ratings: async () => ({ status: "ok", data: data() }) });
    await screen.findByText("Lovely ride");
    fireEvent.click(screen.getByRole("button", { name: "3 or less" }));
    expect(screen.getByText("1 review")).toBeInTheDocument();
    expect(screen.getByText("A bit late")).toBeInTheDocument();
    expect(screen.queryByText("Lovely ride")).not.toBeInTheDocument();
  });
  it("has an honest empty state for a new driver", async () => {
    mountAs("driver", "/driver/ratings", undefined, { ratings: async () => ({ status: "ok", data: data({ count: 0, average: null, counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, reviews: [] }) }) });
    expect(await screen.findByText("No ratings yet")).toBeInTheDocument();
    expect(screen.queryByText("0.0")).not.toBeInTheDocument();
  });
  it("shows the server error instead of sample ratings", async () => {
    mountAs("driver", "/driver/ratings", undefined, { ratings: async () => ({ status: "failed", message: "Can't reach the server." }) });
    expect(await screen.findByText("Couldn't load your ratings")).toBeInTheDocument();
    expect(screen.queryByText(/Smooth, quiet ride/)).not.toBeInTheDocument();
  });
  it("without a service the labelled sample data stays", () => {
    mountAs("driver", "/driver/ratings");
    expect(screen.getByText(/Sample data/)).toBeInTheDocument();
  });
});
