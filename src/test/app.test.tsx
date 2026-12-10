import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, type Role } from "../auth/AuthContext";
import { WalletProvider } from "../payments/WalletContext";
import type { PaymentService } from "../payments/service";
import { ThemeProvider, resolve } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";

const mount = (path: string, role: Role | null = null, service?: PaymentService) =>
  render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><WalletProvider service={service}><BookingProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );

beforeEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme; });

describe("theme", () => {
  it("resolves system preference", () => {
    expect(resolve("system", true)).toBe("dark");
    expect(resolve("system", false)).toBe("light");
    expect(resolve("light", true)).toBe("light");
  });
  it("persists a manual choice and applies it", () => {
    mount("/account");
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("elego.theme")).toBe("dark");
  });
});

describe("login", () => {
  it("validates input and never fakes a successful sign-in", () => {
    mount("/login");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter a valid email or phone number")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
  });
  it("toggles password visibility", () => {
    mount("/login");
    const pw = screen.getByLabelText("Password");
    expect(pw).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(pw).toHaveAttribute("type", "text");
  });
});

describe("dock", () => {
  it("marks the current tab", () => {
    mount("/account");
    expect(screen.getByRole("link", { name: /Account/ })).toHaveAttribute("aria-current", "page");
  });
});

describe("passenger flow", () => {
  it("home -> destination -> pickup -> choose ride -> payment", () => {
    mount("/destination");
    const cont = screen.getByRole("button", { name: "Continue" });
    expect(cont).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /JKIA Terminal 1A/ }));
    expect(screen.getByLabelText("Destination")).toHaveValue("JKIA Terminal 1A");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading", { name: "Confirm pickup" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm pickup" }));
    expect(screen.getByText("Choose your ride")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Standard/ }));
    expect(screen.getByRole("button", { name: /Confirm ride · KES 1,050/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Change payment/ }));
    fireEvent.click(screen.getByRole("button", { name: /Elego wallet/ }));
    expect(screen.getByRole("button", { name: /Elego wallet/ })).toHaveAttribute("aria-pressed", "true");
  });
  it("finding driver never claims a match", () => {
    mount("/finding-driver");
    expect(screen.getByText("Finding your driver")).toBeInTheDocument();
    expect(screen.queryByText(/Mercy/)).not.toBeInTheDocument();
  });
  it("rating can be changed", () => {
    mount("/ride/rate");
    fireEvent.click(screen.getByRole("radio", { name: "3 stars" }));
    expect(screen.getByRole("radio", { name: "3 stars" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("driver", () => {
  it("denies driver screens without a driver role", () => {
    mount("/driver");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
    expect(screen.queryByText("Driver dashboard")).not.toBeInTheDocument();
  });
  it("denies driver screens to passengers", () => {
    mount("/driver/earnings", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("online toggle works and hides requests when offline", () => {
    mount("/driver", "driver");
    expect(screen.getByText("You're online")).toBeInTheDocument();
    expect(screen.getByText("New ride request")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Online status" }));
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.queryByText("New ride request")).not.toBeInTheDocument();
  });
  it("request -> pickup -> active ride", () => {
    mount("/driver/request", "driver");
    fireEvent.click(screen.getByRole("button", { name: "Accept ride" }));
    expect(screen.getByRole("heading", { name: "Head to pickup" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I've arrived" }));
    expect(screen.getByRole("heading", { name: "Trip in progress" })).toBeInTheDocument();
  });
  it("earnings marks the Wallet tab, not Home", () => {
    mount("/driver/earnings", "driver");
    expect(screen.getByRole("link", { name: /Wallet/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Home/ })).not.toHaveAttribute("aria-current");
  });
});

describe("wallet & payments", () => {
  const toConfirm = (service?: PaymentService) => {
    mount("/wallet/deposit", null, service);
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
  };
  it("wallet home shows balance and links", () => {
    mount("/wallet");
    expect(screen.getByText("KES 24,580")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deposit" })).toHaveAttribute("href", "/wallet/deposit");
    expect(screen.getByRole("link", { name: /Wallet/ })).toHaveAttribute("aria-current", "page");
  });
  it("deposit validates the amount", () => {
    mount("/wallet/deposit");
    fireEvent.change(screen.getByLabelText("Amount (KES)"), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(screen.getByText("Enter an amount of at least KES 1")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Amount (KES)"), { target: { value: "999999" } });
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(screen.getByText(/Maximum deposit/)).toBeInTheDocument();
  });
  it("withdrawal cannot exceed the balance", () => {
    mount("/wallet/withdraw");
    fireEvent.change(screen.getByLabelText("Withdrawal amount (KES)"), { target: { value: "30000" } });
    fireEvent.click(screen.getByRole("button", { name: "Review withdrawal" }));
    expect(screen.getByText("Amount is more than your available balance")).toBeInTheDocument();
  });
  it("validates the M-Pesa number before submitting", () => {
    toConfirm();
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm transaction" }));
    expect(screen.getByText(/valid Safaricom number/)).toBeInTheDocument();
  });
  it("never shows success when no payment provider is connected", async () => {
    toConfirm();
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm transaction" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No money was moved");
    expect(screen.queryByText("Transaction successful")).not.toBeInTheDocument();
  });
  it("shows success only when the provider confirms", async () => {
    const svc: PaymentService = { submit: async (r) => ({ status: "confirmed", payment: { reference: "REF123", kind: r.kind, method: r.method, amount: r.amount } }) };
    toConfirm(svc);
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm transaction" }));
    expect(await screen.findByText("Transaction successful")).toBeInTheDocument();
    expect(screen.getByText("REF123")).toBeInTheDocument();
  });
  it("success route is empty without a confirmed payment", () => {
    mount("/wallet/success");
    expect(screen.getByText("No confirmed payment")).toBeInTheDocument();
  });
  it("history filter works", () => {
    mount("/wallet/history");
    expect(screen.getAllByText("Ride payment")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Deposits" }));
    expect(screen.queryByText("Ride payment")).not.toBeInTheDocument();
  });
});
