import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, type Role } from "../auth/AuthContext";
import { ThemeProvider, resolve } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";

const mount = (path: string, role: Role | null = null) =>
  render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><BookingProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></BookingProvider></AuthProvider></ToastProvider></ThemeProvider>,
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
