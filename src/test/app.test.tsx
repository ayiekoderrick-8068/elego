import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SAMPLE_DRIVER, SAMPLE_DRIVER_TRIPS, SAMPLE_EARNINGS_DAYS, SAMPLE_VEHICLE, SAMPLE_WEEK } from "../demo/sample";
import { docState } from "../screens/Vehicle";
import { KEY as PAY_KEY, MAX_NUMBERS, paymentPrefs } from "../payments/preferences";
import { KEY as CONTACTS_KEY, contacts, normalizePhone } from "../safety/contacts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, type Role } from "../auth/AuthContext";
import { WalletProvider } from "../payments/WalletContext";
import type { PaymentService } from "../payments/service";
import { unavailableAuthService, type AuthService } from "../auth/service";
import { launchDestination, resetSplashForTests } from "../splash/launch";
import { ThemeProvider, resolve } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";
import { places } from "../places/store";
import { PromoProvider, codeError, normalizeCode, type PromoService } from "../promos/service";
import { RideProvider, type RideService } from "../rides/service";
import { MessagingProvider, unavailableMessageService, type MessageService } from "../messages/service";

const mount = (path: string, role: Role | null = null, service?: PaymentService, auth?: AuthService) =>
  render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role} service={auth}><WalletProvider service={service}><BookingProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); delete document.documentElement.dataset.theme; delete document.documentElement.dataset.launched; resetSplashForTests(true); });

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

describe("auth", () => {
  const ok = async () => ({ ok: true as const, data: undefined });
  const fake = (over: Partial<AuthService> = {}): AuthService => ({
    signIn: async (r) => ({ ok: true, data: { role: r.role } }), register: ok, requestOtp: ok,
    verifyOtp: async () => ({ ok: true, data: {} }), requestPasswordReset: ok, resetPassword: ok, ...over,
  });
  const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it("welcome routes to register and login", () => {
    mount("/welcome");
    expect(screen.getByRole("button", { name: "Get started" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I already have an account" }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
  it("login never signs in without an auth service", async () => {
    mount("/login");
    type("Email or phone", "user@example.com"); type("Password", "password123");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was sent or changed");
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
  it("login success follows the role the SERVER returns", async () => {
    mount("/login", null, undefined, fake({ signIn: async () => ({ ok: true, data: { role: "driver" } }) }));
    type("Email or phone", "0712345678"); type("Password", "password123");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Driver dashboard")).toBeInTheDocument();
  });
  it("register validates every field", () => {
    mount("/register");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Enter your full name")).toBeInTheDocument();
    expect(screen.getByText(/valid Safaricom number/)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/)).toBeInTheDocument();
    expect(screen.getByText(/accept the Terms/)).toBeInTheDocument();
    type("Password", "password123"); type("Confirm password", "different1");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
  });
  it("register goes to OTP only when the service accepts it", async () => {
    mount("/register", null, undefined, fake());
    type("Full name", "Jane Doe"); type("Phone number", "0712345678"); type("Password", "password123"); type("Confirm password", "password123");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your phone" })).toBeInTheDocument();
  });
  it("register stays put with no service", async () => {
    mount("/register");
    type("Full name", "Jane Doe"); type("Phone number", "0712345678"); type("Password", "password123"); type("Confirm password", "password123");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nothing was sent or changed");
    expect(screen.queryByRole("heading", { name: "Check your phone" })).not.toBeInTheDocument();
  });
  it("OTP: needs 6 digits, accepts paste, advances", async () => {
    mount("/verify-otp?purpose=reset", null, undefined, fake());
    const verify = screen.getByRole("button", { name: "Verify code" });
    expect(verify).toBeDisabled();
    fireEvent.paste(screen.getByLabelText("Digit 1"), { clipboardData: { getData: () => "123456" } });
    expect(verify).toBeEnabled();
    expect(screen.getByLabelText("Digit 6")).toHaveValue("6");
    fireEvent.click(verify);
    expect(await screen.findByRole("heading", { name: "New password" })).toBeInTheDocument();
  });
  it("OTP shows the resend countdown", () => {
    mount("/verify-otp");
    expect(screen.getByText("Resend code in 00:30")).toBeInTheDocument();
  });
  it("forgot password validates then calls the service", async () => {
    mount("/forgot-password", null, undefined, fake());
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(screen.getByText("Enter a valid email or phone number")).toBeInTheDocument();
    type("Email or phone number", "a@b.co");
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(await screen.findByRole("heading", { name: "Check your phone" })).toBeInTheDocument();
  });
  it("reset password validates match and length", async () => {
    mount("/reset-password", null, undefined, fake());
    type("New password", "short"); type("Confirm password", "other");
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
    type("New password", "longenough1"); type("Confirm password", "longenough1");
    fireEvent.click(screen.getByRole("button", { name: "Reset password" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    });
});

describe("launch splash", () => {
  const setReduced = (on: boolean) => {
    window.matchMedia = ((q: string) => ({
      matches: on && q.includes("reduce"), media: q, onchange: null,
      addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  };
  beforeEach(() => { resetSplashForTests(false); vi.useFakeTimers(); setReduced(false); });
  afterEach(() => { vi.useRealTimers(); setReduced(false); resetSplashForTests(true); });
  const step = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  const finish = (ms = 2800) => { step(Math.min(ms, 2400)); if (ms > 2400) { step(100); step(ms - 2500 > 0 ? ms - 2500 : 0); } };

  it("plays on cold launch with the tagline and removes itself after the crossfade", () => {
    mount("/");
    expect(screen.getByTestId("splash")).toBeInTheDocument();
    expect(screen.getByText("Clean Rides Ahead.")).toBeInTheDocument();
    finish(2300); expect(screen.getByTestId("splash")).not.toHaveClass("sp--leaving");
    finish(200); expect(screen.getByTestId("splash")).toHaveClass("sp--leaving");
    finish(400); expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
    expect(document.documentElement.dataset.launched).toBe("1");
  });
  it("new user lands on onboarding", () => {
    mount("/"); finish();
    expect(screen.getByRole("heading", { name: "Go electric." })).toBeInTheDocument();
  });
  it("onboarding walks through three slides and Get started marks it seen", () => {
    mount("/"); finish();
    const next = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("img", { name: "Slide 1 of 3" })).toBeInTheDocument();
    next();
    expect(screen.getByRole("heading", { name: "Ride in a few taps." })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Slide 2 of 3" })).toBeInTheDocument();
    next();
    expect(screen.getByRole("heading", { name: "Help is close by." })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
    expect(screen.getByRole("heading", { name: "Ride in a few taps." })).toBeInTheDocument();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(localStorage.getItem("elego.onboarded")).toBe("1");
    expect(screen.getByRole("heading", { name: /Move cleaner/ })).toBeInTheDocument();
  });
  it("Skip on slide 2 also finishes onboarding", () => {
    mount("/"); finish();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(localStorage.getItem("elego.onboarded")).toBe("1");
  });
  it("returning signed-out user lands on login", () => {
    localStorage.setItem("elego.onboarded", "1");
    mount("/"); finish();
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
  it("authenticated passenger lands on the passenger home, driver on the driver dashboard", () => {
    localStorage.setItem("elego.onboarded", "1");
    const a = mount("/", "passenger"); finish();
    expect(screen.getByRole("link", { name: /Wallet/ })).toBeInTheDocument();
    expect(screen.queryByText("Driver access required")).not.toBeInTheDocument();
    a.unmount();
    resetSplashForTests(false);
    mount("/", "driver"); finish();
    expect(screen.queryByRole("heading", { name: "Welcome back" })).not.toBeInTheDocument();
    expect(screen.queryByText("Driver access required")).not.toBeInTheDocument();
  });
  it("a passenger is never routed into driver screens", () => {
    mount("/driver", "passenger"); finish();
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("does not replay on in-app navigation or after the first run", () => {
    mount("/"); finish();
    expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
  });
  it("waits for a slow session restore, then follows the server-assigned role", async () => {
    localStorage.setItem("elego.onboarded", "1");
    let resolve!: (v: { ok: true; data: { role: "driver" } }) => void;
    const auth = { ...unavailableAuthService, restoreSession: () => new Promise<{ ok: true; data: { role: "driver" } }>((r) => { resolve = r; }) } as AuthService;
    mount("/", null, undefined, auth);
    finish(3000);
    expect(screen.getByTestId("splash")).toBeInTheDocument(); // still holding: session not confirmed yet
    await act(async () => { resolve({ ok: true, data: { role: "driver" } }); });
    finish(600);
    expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Welcome back" })).not.toBeInTheDocument();
  });
  it("gives up on a hung session check after the cap and falls back to login", () => {
    localStorage.setItem("elego.onboarded", "1");
    const auth = { ...unavailableAuthService, restoreSession: () => new Promise(() => {}) } as unknown as AuthService;
    mount("/", null, undefined, auth);
    finish(4500);
    expect(screen.getByTestId("splash")).toBeInTheDocument();
    finish(500);
    expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
  });
  it("uses a static, shorter fallback with reduced motion", () => {
    setReduced(true);
    mount("/");
    expect(screen.getByTestId("splash")).toHaveClass("sp--reduced");
    finish(1000); finish(300);
    expect(screen.queryByTestId("splash")).not.toBeInTheDocument();
  });
  it("renders the splash in dark theme without changing structure", () => {
    localStorage.setItem("elego.theme", "dark");
    mount("/");
    expect(screen.getByTestId("splash")).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
  it("launchDestination maps every state", () => {
    expect(launchDestination(null, false)).toBe("/onboarding");
    expect(launchDestination(null, true)).toBe("/login");
    expect(launchDestination("passenger", true)).toBe("/home");
    expect(launchDestination("driver", true)).toBe("/driver");
  });
});

describe("account & notifications", () => {
  it("signed-out account prompts sign in and hides profile rows", () => {
    mount("/account");
    expect(screen.getByText("You're not signed in")).toBeInTheDocument();
    expect(screen.queryByText("Edit profile")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sign out/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
  it("signed-in account shows profile rows and signs out to login", () => {
    mount("/account", "passenger");
    expect(screen.getByText("Edit profile")).toBeInTheDocument();
    expect(screen.getByText(/Sample profile/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Sign out/ }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
  it("driver account shows driver tabs and earnings row", () => {
    mount("/account", "driver");
    expect(screen.getByRole("button", { name: /Earnings/ })).toBeInTheDocument();
  });
  it("account links to notifications and the header bell opens them", () => {
    mount("/account");
    fireEvent.click(screen.getAllByRole("button", { name: /^Notifications$/ })[1]);
    expect(screen.getByRole("heading", { name: "Notifications", level: 1 })).toBeInTheDocument();
  });
  it("marks notifications read individually and all at once", () => {
    mount("/notifications");
    expect(screen.getByText("2 unread")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Your driver is arriving/ }));
    expect(screen.getByText("1 unread")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(screen.getByText("You're all caught up.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark all read" })).not.toBeInTheDocument();
  });
});

describe("edit profile, security, help", () => {
  const ok = async () => ({ ok: true as const, data: undefined });
  it("require sign-in", () => {
    mount("/security");
    expect(screen.getByText("Sign in required")).toBeInTheDocument();
  });
  it("edit profile validates, and never claims 'saved' when the service is not connected", async () => {
    mount("/profile/edit", "passenger");
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "A" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Enter your full name")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid Kenyan mobile number")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Jane Doe" } });
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/Nothing was sent or changed/)).toBeInTheDocument();
    expect(screen.queryByText("Profile updated.")).not.toBeInTheDocument();
  });
  it("edit profile confirms only when the service succeeds", async () => {
    const updateProfile = vi.fn(ok);
    mount("/profile/edit", "passenger", undefined, { ...unavailableAuthService, updateProfile } as AuthService);
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "+254712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile updated.")).toBeInTheDocument();
    expect(updateProfile).toHaveBeenCalledWith({ name: "Demo Rider", phone: "+254712345678", email: undefined });
  });
  it("security validates the password change and reports service failure", async () => {
    mount("/security", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByText("Enter your current password")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "oldpassword1" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "newpassword1" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "different1" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(screen.getByText("Passwords don't match")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "newpassword1" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText(/Nothing was sent or changed/)).toBeInTheDocument();
    expect(screen.getByText(/Not available yet/)).toBeInTheDocument(); // 2-step verification not faked
  });
  it("help lists FAQs and does not invent contact details", () => {
    mount("/help");
    expect(screen.getByText("How do I add money to my wallet?")).toBeInTheDocument();
    expect(screen.getByText("Support contact not configured")).toBeInTheDocument();
  });
  it("account menu reaches the new screens", () => {
    mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Security/ }));
    expect(screen.getByRole("heading", { name: "Password" })).toBeInTheDocument();
  });
});

describe("activity & receipt", () => {
  it("lists trips grouped by day and filters by status", () => {
    mount("/activity");
    expect(screen.getByRole("heading", { name: "Your trips" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /to .*, (completed|cancelled)/ })).toHaveLength(7);
    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(screen.getAllByRole("link", { name: /cancelled/ })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Completed" }));
    expect(screen.queryByRole("link", { name: /cancelled/ })).not.toBeInTheDocument();
  });
  it("opens a receipt from a trip row", () => {
    mount("/activity");
    fireEvent.click(screen.getByRole("link", { name: /Sarit Centre to JKIA Terminal 1A/ }));
    expect(screen.getByText("KES 850")).toBeInTheDocument();
    expect(screen.getByText(/Sample trip/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Share receipt" })).toBeInTheDocument();
  });
  it("cancelled trips show no charge and no share", () => {
    mount("/receipt/trip-3");
    expect(screen.getByText("No charge")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share receipt" })).not.toBeInTheDocument();
  });
  it("unknown receipt id shows not-found, not fake data", () => {
    mount("/receipt/nope");
    expect(screen.getByText("Receipt not found")).toBeInTheDocument();
  });
  it("trip-complete 'View receipt' opens the current-trip receipt", () => {
    mount("/ride/complete");
    fireEvent.click(screen.getByRole("button", { name: "View receipt" }));
    expect(screen.getByText("Total fare")).toBeInTheDocument();
    expect(screen.getByText(/official invoice isn't available/)).toBeInTheDocument();
  });
  it("dock Activity tab is active on /activity", () => {
    mount("/activity");
    expect(screen.getByRole("link", { name: /Activity/ })).toHaveAttribute("aria-current", "page");
  });
});

describe("driver payout history", () => {
  it("is denied to passengers and signed-out users", () => {
    mount("/payout-history", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("lists payouts with statuses and filters them", () => {
    mount("/payout-history", "driver");
    expect(screen.getByText("Paid out")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /payout,/ })).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Failed" }));
    expect(screen.getAllByRole("link", { name: /payout,/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Pending" }));
    expect(screen.getByRole("link", { name: "KES 5,000 payout, Pending" })).toBeInTheDocument();
  });
  it("opens a payout's detail from the list", () => {
    mount("/payout-history", "driver");
    fireEvent.click(screen.getByRole("link", { name: "KES 3,200 payout, Paid" }));
    expect(screen.getByRole("heading", { name: "Payout" })).toBeInTheDocument();
    expect(screen.getByText("SAMPLE-0004")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText(/Sample payout/)).toBeInTheDocument();
  });
  it("detail is denied to passengers", () => {
    mount("/payout-history/p2", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("pending detail never claims it was paid and explains the wait", () => {
    mount("/payout-history/p1", "driver");
    expect(screen.getByText(/Waiting for confirmation/)).toBeInTheDocument();
    expect(screen.queryByText("Completed")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent("Processing");
  });
  it("failed detail shows the reason and offers a retry via withdraw and support", () => {
    mount("/payout-history/p4", "driver");
    expect(screen.getByRole("alert")).toHaveTextContent(/could not complete/);
    expect(screen.getByRole("link", { name: /Contact support/ })).toHaveAttribute("href", "/help");
    fireEvent.click(screen.getByRole("button", { name: "Try withdrawing again" }));
    expect(screen.getAllByRole("heading", { name: /Withdraw/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Try withdrawing again" })).not.toBeInTheDocument();
  });
  it("copies the reference to the clipboard", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount("/payout-history/p2", "driver");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy reference" })); });
    expect(writeText).toHaveBeenCalledWith("SAMPLE-0004");
  });
  it("shows not-found for an unknown payout", () => {
    mount("/payout-history/nope", "driver");
    expect(screen.getByText("Payout not found")).toBeInTheDocument();
  });
  it("is reachable from driver earnings", () => {
    mount("/driver/earnings", "driver");
    fireEvent.click(screen.getByRole("link", { name: /Payout history/ }));
    expect(screen.getByRole("heading", { name: "Payout history" })).toBeInTheDocument();
  });
});

describe("driver earnings detail", () => {
  it("daily breakdown on earnings sums to the week and links to each day", () => {
    mount("/driver/earnings", "driver");
    expect(screen.getByText("KES 12,450")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /rides$/ })).toHaveLength(7);
    fireEvent.click(screen.getByRole("link", { name: "Thursday, KES 2,450, 5 rides" }));
    expect(screen.getByRole("heading", { name: "Thursday" })).toBeInTheDocument();
    expect(screen.getByText("KES 490")).toBeInTheDocument(); // 2450 / 5
    expect(screen.getByText("Your best day this week.")).toBeInTheDocument();
    expect(screen.getByText(/aren't broken out yet/)).toBeInTheDocument();
  });
  it("is denied to passengers", () => {
    mount("/driver/earnings/mon", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("navigates to the previous and next day, with no previous on Monday and no next on Sunday", () => {
    mount("/driver/earnings/mon", "driver");
    expect(screen.queryByRole("button", { name: /‹/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Tuesday/ }));
    expect(screen.getByRole("heading", { name: "Tuesday" })).toBeInTheDocument();
    expect(screen.getByText("+KES 121")).toBeInTheDocument(); // 1900 - 1778.57 rounded
  });
  it("Sunday has no next day, and an unknown day shows not-found", () => {
    mount("/driver/earnings/sun", "driver");
    expect(screen.queryByRole("button", { name: /›/ })).not.toBeInTheDocument();
  });
  it("shows not-found for an unknown day", () => {
    mount("/driver/earnings/xyz", "driver");
    expect(screen.getByText("Day not found")).toBeInTheDocument();
  });
  it("the chart and totals come from the same data", () => {
    expect(SAMPLE_EARNINGS_DAYS.reduce((a, d) => a + d.amount, 0)).toBe(SAMPLE_WEEK.total);
    expect(SAMPLE_EARNINGS_DAYS.reduce((a, d) => a + d.rides, 0)).toBe(SAMPLE_WEEK.rides);
  });
});

describe("driver trip history", () => {
  it("is denied to passengers", () => {
    mount("/driver/trips", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("lists driver trips with earnings that match today's total", () => {
    mount("/driver/trips", "driver");
    expect(screen.getByRole("heading", { name: "Your trips" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: / to .*, (completed|cancelled)$/ })).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getAllByRole("link", { name: / to .*, completed$/ })).toHaveLength(5);
    expect(screen.getByText("KES 2,450")).toBeInTheDocument();
    expect(screen.getByText("5 completed trips · sample data")).toBeInTheDocument();
  });
  it("filters by status and shows a cancelled chip without an amount", () => {
    mount("/driver/trips", "driver");
    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(screen.getAllByRole("link", { name: /cancelled$/ })).toHaveLength(2);
    expect(screen.getAllByText("Cancelled").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("KES 0")).toBeInTheDocument();
    expect(screen.getByText("0 completed trips · sample data")).toBeInTheDocument();
  });
  it("combines filters, shows an empty state and clears them", () => {
    mount("/driver/trips?status=cancelled&period=1", "driver");
    expect(screen.getByText("No trips match")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(screen.getAllByRole("link", { name: / to / })).toHaveLength(12);
  });
  it("ignores invalid filter values in the URL", () => {
    mount("/driver/trips?status=<script>&period=bogus", "driver");
    expect(screen.getAllByRole("link", { name: / to / })).toHaveLength(12);
  });
  it("driver Activity tab opens it, and /activity redirects drivers here", () => {
    mount("/activity", "driver");
    expect(screen.getByRole("heading", { name: "Trip history" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Activity/ })).toHaveAttribute("aria-current", "page");
  });
  it("passengers still get the passenger activity screen", () => {
    mount("/activity", "passenger");
    expect(screen.getByRole("heading", { name: "Activity" })).toBeInTheDocument();
  });
  it("opens a trip's detail from the list", () => {
    mount("/driver/trips", "driver");
    fireEvent.click(screen.getByRole("link", { name: "Sarit Centre to Nairobi CBD, completed" }));
    expect(screen.getByRole("heading", { name: "Trip" })).toBeInTheDocument();
    expect(screen.getByText("KES 560")).toBeInTheDocument();
    expect(screen.getByText("Brian")).toBeInTheDocument();
    expect(screen.getByText("8.8 km")).toBeInTheDocument();
    expect(screen.getByText("SAMPLE-DT-2")).toBeInTheDocument();
    expect(screen.getByText(/Riders are shown by first name only/)).toBeInTheDocument();
  });
  it("cancelled trip detail shows no earnings, distance or time", () => {
    mount("/driver/trips/dt-7", "driver");
    expect(screen.getByText("None")).toBeInTheDocument();
    expect(screen.getByText(/no earnings or distance/)).toBeInTheDocument();
    expect(screen.queryByText("Distance")).not.toBeInTheDocument();
    expect(screen.queryByText("Trip time")).not.toBeInTheDocument();
  });
  it("trip detail is denied to passengers and unknown ids show not-found", () => {
    const a = mount("/driver/trips/dt-1", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
    a.unmount();
    mount("/driver/trips/nope", "driver");
    expect(screen.getByText("Trip not found")).toBeInTheDocument();
  });
  it("sample trip ids are well-formed and unique (the detail route depends on them)", () => {
    for (const tr of SAMPLE_DRIVER_TRIPS) expect(tr.id).toMatch(/^dt-\d+$/);
    expect(new Set(SAMPLE_DRIVER_TRIPS.map((tr) => tr.id)).size).toBe(SAMPLE_DRIVER_TRIPS.length);
  });
});

describe("driver ratings & reviews", () => {
  it("is denied to passengers", () => {
    mount("/driver/ratings", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("derives the average and count from the distribution", () => {
    mount("/driver/ratings", "driver");
    expect(screen.getByRole("heading", { name: "Your rating" })).toBeInTheDocument();
    expect(screen.getByText("4.8")).toBeInTheDocument(); // 647 / 136
    expect(screen.getByText("136 ratings")).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "5 stars: 112 ratings" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "5 out of 5 stars" }).length).toBeGreaterThan(0);
  });
  it("lists reviews, filters them, and handles reviews without a comment", () => {
    mount("/driver/ratings", "driver");
    expect(screen.getAllByRole("article")).toHaveLength(8);
    expect(screen.getAllByText("No comment left.")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "3 or less" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "4 stars" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByText("2 reviews")).toBeInTheDocument();
  });
  it("ignores an invalid filter value in the URL", () => {
    mount("/driver/ratings?stars=<script>", "driver");
    expect(screen.getAllByRole("article")).toHaveLength(8);
  });
  it("is reachable from the driver account and not offered to passengers", () => {
    const a = mount("/account", "driver");
    fireEvent.click(screen.getByRole("button", { name: /Ratings & reviews/ }));
    expect(screen.getByRole("heading", { name: "Your rating" })).toBeInTheDocument();
    a.unmount();
    mount("/account", "passenger");
    expect(screen.queryByRole("button", { name: /Ratings & reviews/ })).not.toBeInTheDocument();
  });
});

describe("driver dock highlighting", () => {
  it.each([
    ["/driver/ratings", "Account"],
    ["/driver/vehicle", "Account"],
    ["/payout-history", "Wallet"],
    ["/payout-history/p1", "Wallet"],
    ["/driver/earnings/thu", "Wallet"],
    ["/driver/trips/dt-1", "Activity"],
    ["/driver", "Home"],
  ])("%s highlights %s", (path, tab) => {
    mount(path, "driver");
    expect(screen.getByRole("link", { name: new RegExp(`^${tab}`) })).toHaveAttribute("aria-current", "page");
  });
});

describe("safety centre", () => {
  const seed = (list: unknown) => { localStorage.setItem(CONTACTS_KEY, JSON.stringify(list)); contacts._reset(); };
  it("is available signed out or in, with real emergency dial links", () => {
    mount("/safety");
    expect(screen.getByRole("heading", { name: "Safety centre", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call 999, Police & emergency" })).toHaveAttribute("href", "tel:999");
    expect(screen.getByRole("link", { name: "Call 112, General emergency" })).toHaveAttribute("href", "tel:112");
    expect(screen.getByText(/can't contact emergency services/)).toBeInTheDocument();
  });
  it("says live trip sharing is unavailable and that contacts are not notified", () => {
    mount("/safety", "passenger");
    expect(screen.getByText("Not available yet")).toBeInTheDocument();
    expect(screen.getByText(/does not notify them/)).toBeInTheDocument();
  });
  it("normalises Kenyan numbers and rejects others", () => {
    expect(normalizePhone("0712 345 678")).toBe("+254712345678");
    expect(normalizePhone("+254-112-345-678")).toBe("+254112345678");
    expect(normalizePhone("254712345678")).toBe("+254712345678");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("0212345678")).toBeNull();
  });
  it("adds a trusted contact, persists it on-device, and offers a call link", () => {
    mount("/safety", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Add a trusted contact" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Mum" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "0712 345 678" } });
    fireEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(screen.getByText("Mum")).toBeInTheDocument();
    expect(screen.getByText("+254 712 345 678")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call Mum" })).toHaveAttribute("href", "tel:+254712345678");
    expect(JSON.parse(localStorage.getItem(CONTACTS_KEY)!)[0]).toMatchObject({ name: "Mum", phone: "+254712345678" });
  });
  it("validates name and number, and rejects duplicates", () => {
    seed([{ id: "a", name: "Mum", phone: "+254712345678" }]);
    mount("/safety", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Add a trusted contact" }));
    fireEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(screen.getByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid Kenyan mobile number")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Also Mum" } });
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(screen.getByText("That number is already added")).toBeInTheDocument();
    expect(contacts.list()).toHaveLength(1);
  });
  it("asks before removing with a danger-styled confirm, and cancel keeps the contact", () => {
    seed([{ id: "a", name: "Mum", phone: "+254712345678" }]);
    mount("/safety", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Remove Mum" }));
    const dlg = screen.getByRole("alertdialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Mum")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Mum" }));
    const confirm = within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove" });
    expect(confirm).toHaveClass("btn--danger");
    fireEvent.click(confirm);
    expect(screen.queryByText("Mum")).not.toBeInTheDocument();
    expect(screen.getByText("No trusted contacts yet")).toBeInTheDocument();
  });
  it("enforces the contact limit", () => {
    seed(Array.from({ length: 5 }, (_, i) => ({ id: `c${i}`, name: `Person ${i}`, phone: `+25471234567${i}` })));
    mount("/safety", "passenger");
    expect(screen.getByRole("button", { name: /Limit of 5 reached/ })).toBeDisabled();
    expect(contacts.add({ name: "Extra", phone: "0722000000" }).ok).toBe(false);
  });
  it("ignores corrupt or hostile stored data", () => {
    seed([{ id: "a", name: "<img src=x onerror=alert(1)>", phone: "0712345678" }, { id: "b", name: "Bad", phone: "nope" }, { id: "a", name: "Dup id", phone: "0711111111" }, "junk", null]);
    expect(contacts.list().map((c) => c.id)).toEqual(["a"]);
    localStorage.setItem(CONTACTS_KEY, "{not json"); contacts._reset();
    expect(contacts.list()).toEqual([]);
  });
  it("signing out clears trusted contacts from the device", () => {
    seed([{ id: "a", name: "Mum", phone: "+254712345678" }]);
    mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Sign out/ }));
    expect(localStorage.getItem(CONTACTS_KEY)).toBeNull();
    expect(contacts.list()).toEqual([]);
  });
  it("is reachable from Account and from the live ride Safety button", () => {
    const a = mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Safety centre/ }));
    expect(screen.getByRole("heading", { name: "Safety centre", level: 1 })).toBeInTheDocument();
    a.unmount();
    mount("/ride/tracking", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Safety/ }));
    expect(screen.getByRole("heading", { name: "Safety centre", level: 1 })).toBeInTheDocument();
  });
  it("drivers see it with their dock", () => {
    mount("/safety", "driver");
    expect(screen.getByRole("link", { name: /Wallet/ })).toBeInTheDocument();
  });
});

describe("cancel ride", () => {
  const mountCancel = (path: string, svc?: RideService) =>
    render(
      <ThemeProvider><ToastProvider><AuthProvider initialRole="passenger"><WalletProvider><BookingProvider>
        <RideProvider service={svc ?? {}}><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></RideProvider>
      </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
    );
  it("Cancel request on the searching screen opens the cancel screen (it no longer jumps home)", () => {
    mountCancel("/finding-driver");
    fireEvent.click(screen.getByRole("button", { name: "Cancel request" }));
    expect(screen.getByRole("heading", { name: "Cancel this ride?" })).toBeInTheDocument();
    expect(screen.getByText(/No driver has accepted/)).toBeInTheDocument();
  });
  it("the live ride screen offers Cancel ride", () => {
    mountCancel("/ride/tracking");
    fireEvent.click(screen.getByRole("link", { name: "Cancel ride" }));
    expect(screen.getByRole("heading", { name: "Cancel this ride?" })).toBeInTheDocument();
    expect(screen.getByText(/fee rules aren't connected/)).toBeInTheDocument();
  });
  it("reasons are optional, single-select and can be unselected", () => {
    mountCancel("/ride/cancel?stage=searching");
    const r = screen.getByRole("radio", { name: "Waiting too long" });
    fireEvent.click(r);
    expect(r).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: "Other" }));
    expect(r).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("radio", { name: "Other" }));
    expect(screen.getByRole("radio", { name: "Other" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("button", { name: "Cancel ride" })).toBeEnabled();
  });
  it("uses a different reason list while a driver is arriving", () => {
    mountCancel("/ride/cancel?stage=arriving");
    expect(screen.getByRole("radio", { name: "Driver is taking too long" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Waiting too long" })).not.toBeInTheDocument();
  });
  it("with no service, cancelling during search clears the local request and says nothing was sent", async () => {
    mountCancel("/ride/cancel?stage=searching");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel ride" })); });
    expect(screen.getByText("Ride cancelled")).toBeInTheDocument();
    expect(screen.getByText(/hadn't been sent to any driver/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to home" }));
    expect(screen.getByRole("link", { name: /Wallet/ })).toBeInTheDocument();
  });
  it("with no service, cancelling an arriving ride is NOT reported as cancelled", async () => {
    mountCancel("/ride/cancel?stage=arriving");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel ride" })); });
    expect(screen.getByRole("alert")).toHaveTextContent(/was not cancelled/);
    expect(screen.queryByText("Ride cancelled")).not.toBeInTheDocument();
  });
  it("a connected service receives the stage and reason, and only its confirmation shows success", async () => {
    const cancel = vi.fn().mockResolvedValue({ status: "confirmed", message: "Driver notified. No fee charged." });
    mountCancel("/ride/cancel?stage=arriving", { cancel });
    fireEvent.click(screen.getByRole("radio", { name: "Booked by mistake" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel ride" })); });
    expect(cancel).toHaveBeenCalledWith({ stage: "arriving", reason: "Booked by mistake" });
    expect(screen.getByText("Ride cancelled")).toBeInTheDocument();
    expect(screen.getByText("Driver notified. No fee charged.")).toBeInTheDocument();
  });
  it("a failing or throwing service keeps the ride and shows the error", async () => {
    const cancel = vi.fn().mockResolvedValueOnce({ status: "failed", message: "Too late to cancel." }).mockRejectedValueOnce(new Error("net"));
    mountCancel("/ride/cancel?stage=arriving", { cancel });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel ride" })); });
    expect(screen.getByRole("alert")).toHaveTextContent("Too late to cancel.");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel ride" })); });
    expect(screen.getByRole("alert")).toHaveTextContent(/Something went wrong/);
    expect(screen.queryByText("Ride cancelled")).not.toBeInTheDocument();
  });
  it("Keep my ride returns to the ride screen, and a bogus stage falls back safely", () => {
    mountCancel("/ride/cancel?stage=<script>");
    expect(screen.getByRole("radio", { name: "Driver is taking too long" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep my ride" }));
    expect(screen.getByText("Driver arriving")).toBeInTheDocument();
  });
  it("the confirm button uses the danger style", () => {
    mountCancel("/ride/cancel");
    expect(screen.getByRole("button", { name: "Cancel ride" })).toHaveClass("btn--danger");
  });
});

describe("payment methods", () => {
  const seedPrefs = (p: unknown) => { localStorage.setItem(PAY_KEY, JSON.stringify(p)); paymentPrefs._reset(); };
  it("is reachable from Account (passengers only) and from the ride payment screen", () => {
    const a = mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Payment methods/ }));
    expect(screen.getByRole("heading", { name: "Payment methods", level: 1 })).toBeInTheDocument();
    a.unmount();
    const b = mount("/account", "driver");
    expect(screen.queryByRole("button", { name: /Payment methods/ })).not.toBeInTheDocument();
    b.unmount();
    mount("/payment-method", "passenger");
    fireEvent.click(screen.getByRole("link", { name: "Manage payment methods" }));
    expect(screen.getByRole("heading", { name: "Payment methods", level: 1 })).toBeInTheDocument();
  });
  it("sets and clears a default method, persisting it on-device", () => {
    mount("/payment-methods", "passenger");
    const wallet = screen.getByRole("radio", { name: /Elego wallet/ });
    expect(wallet).toHaveAttribute("aria-checked", "false");
    fireEvent.click(wallet);
    expect(wallet).toHaveAttribute("aria-checked", "true");
    expect(JSON.parse(localStorage.getItem(PAY_KEY)!).defaultMethod).toBe("wallet");
    fireEvent.click(wallet);
    expect(wallet).toHaveAttribute("aria-checked", "false");
    expect(JSON.parse(localStorage.getItem(PAY_KEY)!).defaultMethod).toBeNull();
  });
  it("a stored default is used for new bookings", () => {
    seedPrefs({ defaultMethod: "cash", numbers: [] });
    mount("/payment-method", "passenger");
    expect(screen.getByRole("button", { name: /^Cash/ })).toHaveAttribute("aria-pressed", "true");
  });
  it("cards are shown as unavailable and no card fields exist anywhere on the screen", () => {
    mount("/payment-methods", "passenger");
    expect(screen.getByText("Debit / credit card").closest("[aria-disabled]")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(/won't ask for card details/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/card number|cvv|expiry/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /card/i })).not.toBeInTheDocument();
  });
  it("saves a normalised M-Pesa number and says it isn't verified", () => {
    mount("/payment-methods", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Add an M-Pesa number" }));
    expect(screen.getByText(/doesn't link or verify/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("M-Pesa number"), { target: { value: "0712 345 678" } });
    fireEvent.click(screen.getByRole("button", { name: "Save number" }));
    expect(screen.getByText("+254 712 345 678")).toBeInTheDocument();
    expect(screen.getByText("Not verified")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(PAY_KEY)!).numbers[0].phone).toBe("+254712345678");
  });
  it("rejects invalid and duplicate numbers", () => {
    seedPrefs({ defaultMethod: null, numbers: [{ id: "a", phone: "+254712345678" }] });
    mount("/payment-methods", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Add an M-Pesa number" }));
    fireEvent.change(screen.getByLabelText("M-Pesa number"), { target: { value: "12345" } });
    fireEvent.click(screen.getByRole("button", { name: "Save number" }));
    expect(screen.getByText(/Enter a valid Safaricom number/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("M-Pesa number"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Save number" }));
    expect(screen.getByText("That number is already saved")).toBeInTheDocument();
    expect(paymentPrefs.get().numbers).toHaveLength(1);
  });
  it("asks before removing with a danger confirm; cancel keeps the number", () => {
    seedPrefs({ defaultMethod: null, numbers: [{ id: "a", phone: "+254712345678" }] });
    mount("/payment-methods", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Remove \+254 712 345 678/ }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("+254 712 345 678")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Remove \+254 712 345 678/ }));
    const confirm = within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove" });
    expect(confirm).toHaveClass("btn--danger");
    fireEvent.click(confirm);
    expect(screen.getByText("No saved numbers")).toBeInTheDocument();
  });
  it(`limits saved numbers to ${MAX_NUMBERS}`, () => {
    seedPrefs({ defaultMethod: null, numbers: [1, 2, 3].map((i) => ({ id: `n${i}`, phone: `+25471234567${i}` })) });
    mount("/payment-methods", "passenger");
    expect(screen.getByRole("button", { name: /Limit of 3 reached/ })).toBeDisabled();
    expect(paymentPrefs.addNumber("0722000000").ok).toBe(false);
  });
  it("ignores corrupt or hostile stored data", () => {
    seedPrefs({ defaultMethod: "bitcoin", numbers: [{ id: "a", phone: "<script>" }, { id: "b", phone: "0712345678" }, { id: "b", phone: "0711111111" }, null, "x"] });
    expect(paymentPrefs.get()).toEqual({ defaultMethod: null, numbers: [{ id: "b", phone: "+254712345678" }] });
    localStorage.setItem(PAY_KEY, "{bad"); paymentPrefs._reset();
    expect(paymentPrefs.get()).toEqual({ defaultMethod: null, numbers: [] });
  });
  it("a saved number pre-fills M-Pesa deposits", () => {
    seedPrefs({ defaultMethod: null, numbers: [{ id: "a", phone: "+254712345678" }] });
    mount("/wallet/deposit", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /^Continue/ }));
    expect(screen.getByLabelText("Mobile number")).toHaveValue("+254 712 345 678");
  });
  it("signing out clears payment preferences from the device", () => {
    seedPrefs({ defaultMethod: "wallet", numbers: [{ id: "a", phone: "+254712345678" }] });
    mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Sign out/ }));
    expect(localStorage.getItem(PAY_KEY)).toBeNull();
    expect(paymentPrefs.get()).toEqual({ defaultMethod: null, numbers: [] });
  });
});

describe("promo codes", () => {
  const mountPromo = (svc?: PromoService, role: Role | null = "passenger") =>
    render(
      <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><WalletProvider><BookingProvider>
        <PromoProvider service={svc ?? {}}><MemoryRouter initialEntries={["/promo"]}><App /></MemoryRouter></PromoProvider>
      </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
    );
  const enter = (v: string) => fireEvent.change(screen.getByLabelText("Promo code"), { target: { value: v } });
  const apply = async () => { await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Apply code" })); }); };
  it("normalises and validates code format", () => {
    expect(normalizeCode(" ab c-12 ")).toBe("ABC-12");
    expect(codeError("")).toBe("Enter a promo code");
    expect(codeError("ab")).toMatch(/at least/);
    expect(codeError("x".repeat(21))).toMatch(/at most/);
    expect(codeError("AB<C>")).toMatch(/letters, numbers/);
    expect(codeError("WELCOME10")).toBeUndefined();
  });
  it("is reachable from Account (passengers only) and from payment methods", () => {
    const a = mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Promo codes/ }));
    expect(screen.getByRole("heading", { name: "Promo codes", level: 1 })).toBeInTheDocument();
    a.unmount();
    const b = mount("/account", "driver");
    expect(screen.queryByRole("button", { name: /Promo codes/ })).not.toBeInTheDocument();
    b.unmount();
    mount("/payment-methods", "passenger");
    fireEvent.click(screen.getByRole("link", { name: "Promo codes" }));
    expect(screen.getByRole("heading", { name: "Promo codes", level: 1 })).toBeInTheDocument();
  });
  it("shows a format error without calling anything", async () => {
    mountPromo();
    await apply();
    expect(screen.getByText("Enter a promo code")).toBeInTheDocument();
  });
  it("with no service, a valid code is NOT applied and no discount is shown", async () => {
    mountPromo();
    enter("welcome10");
    await apply();
    expect(screen.getByRole("alert")).toHaveTextContent(/wasn't applied and nothing was changed/);
    expect(screen.queryByText(/% off|discount applied|credit added/i)).not.toBeInTheDocument();
    expect(screen.getByText("No active promos")).toBeInTheDocument();
  });
  it("a connected service gets the normalised code; only 'applied' shows success and clears the field", async () => {
    const redeem = vi.fn().mockResolvedValue({ status: "applied", message: "10% off your next ride." });
    mountPromo({ redeem });
    enter(" welcome 10 ");
    await apply();
    expect(redeem).toHaveBeenCalledWith("WELCOME10");
    expect(screen.getByText("10% off your next ride.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Promo code")).toHaveValue("");
  });
  it("invalid, failed and throwing services show an error and keep the code", async () => {
    const redeem = vi.fn()
      .mockResolvedValueOnce({ status: "invalid", message: "That code isn't valid." })
      .mockRejectedValueOnce(new Error("net"));
    mountPromo({ redeem });
    enter("BADCODE");
    await apply();
    expect(screen.getByRole("alert")).toHaveTextContent("That code isn't valid.");
    expect(screen.getByLabelText("Promo code")).toHaveValue("BADCODE");
    await apply();
    expect(screen.getByRole("alert")).toHaveTextContent(/Something went wrong/);
    expect(screen.queryByText(/% off|applied successfully/i)).not.toBeInTheDocument();
  });
  it("does not store the code on the device", async () => {
    mountPromo();
    enter("WELCOME10");
    await apply();
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/WELCOME10/i);
  });
});

describe("driver vehicle details", () => {
  it("is denied to passengers", () => {
    mount("/driver/vehicle", "passenger");
    expect(screen.getByText("Driver access required")).toBeInTheDocument();
  });
  it("shows the vehicle and flags documents by expiry", () => {
    mount("/driver/vehicle", "driver");
    expect(screen.getByRole("heading", { name: "Your vehicle" })).toBeInTheDocument();
    expect(screen.getAllByText(/KDM 234A/).length).toBeGreaterThan(0);
    expect(screen.getByRole("listitem", { name: "Vehicle registration, Valid, Expires in 310 days" })).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "Inspection certificate, Expiring soon, Expires in 12 days" })).toBeInTheDocument();
    expect(screen.getByText(/1 document needs attention: Inspection certificate/)).toBeInTheDocument();
    expect(screen.getByText(/not an official compliance check/)).toBeInTheDocument();
  });
  it("classifies expiry states at the boundaries", () => {
    expect(docState(-1)).toBe("expired");
    expect(docState(0)).toBe("soon");
    expect(docState(30)).toBe("soon");
    expect(docState(31)).toBe("valid");
  });
  it("offers support, not editing", () => {
    mount("/driver/vehicle", "driver");
    expect(screen.getByRole("link", { name: /Contact support/ })).toHaveAttribute("href", "/help");
    expect(screen.queryByRole("button", { name: /Edit|Save|Upload/ })).not.toBeInTheDocument();
  });
  it("is reachable from the driver account and not offered to passengers", () => {
    const a = mount("/account", "driver");
    fireEvent.click(screen.getByRole("button", { name: /Vehicle details/ }));
    expect(screen.getByRole("heading", { name: "Your vehicle" })).toBeInTheDocument();
    a.unmount();
    mount("/account", "passenger");
    expect(screen.queryByRole("button", { name: /Vehicle details/ })).not.toBeInTheDocument();
  });
  it("the sample plate matches the sample driver's vehicle", () => {
    expect(SAMPLE_DRIVER.vehicle).toContain(SAMPLE_VEHICLE.plate);
  });
});

describe("messages", () => {
  const mountMsg = (svc?: MessageService, role: Role | null = "passenger") =>
    render(
      <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><WalletProvider><BookingProvider>
        <MessagingProvider service={svc ?? unavailableMessageService}><MemoryRouter initialEntries={["/messages"]}><App /></MemoryRouter></MessagingProvider>
      </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
    );
  it("shows the conversation and disables send when empty", () => {
    mountMsg();
    expect(screen.getByRole("log", { name: /Conversation with Mercy Wanjiku/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  });
  it("never marks a message sent when messaging isn't connected, and offers retry", async () => {
    mountMsg();
    fireEvent.change(screen.getByLabelText("Message"), { target: { value: "On my way" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText(/Not sent/)).toBeInTheDocument();
    expect(screen.queryByText(/· Sent/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.getByLabelText("Message")).toHaveValue("");
  });
  it("marks sent only after the service confirms; quick replies send", async () => {
    const send = vi.fn(async () => ({ ok: true as const, data: undefined }));
    mountMsg({ send } as MessageService);
    fireEvent.click(screen.getByRole("button", { name: "I'm here" }));
    expect(await screen.findByText(/· Sent/)).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith({ text: "I'm here" });
  });
  it("a failed message can be retried successfully", async () => {
    const send = vi.fn().mockResolvedValueOnce({ ok: false, message: "Offline." }).mockResolvedValueOnce({ ok: true, data: undefined });
    mountMsg({ send } as unknown as MessageService);
    fireEvent.click(screen.getByRole("button", { name: "Thanks!" }));
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/· Sent/)).toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(2);
  });
  it("driver sees the passenger's name", () => {
    mountMsg(undefined, "driver");
    expect(screen.getByRole("log", { name: /Conversation with Brian/ })).toBeInTheDocument();
  });
  it("is reachable from live tracking and driver pickup", () => {
    const a = mount("/ride/tracking", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Message/ }));
    expect(screen.getByRole("log")).toBeInTheDocument();
    a.unmount();
    mount("/driver/pickup", "driver");
    fireEvent.click(screen.getByRole("button", { name: "Message passenger" }));
    expect(screen.getByRole("log")).toBeInTheDocument();
  });
});

describe("activity filters", () => {
  const trips = () => screen.queryAllByRole("link", { name: /to .*, (completed|cancelled)/ });
  it("filters by period and payment method and shows the count", () => {
    mount("/activity");
    expect(screen.getByText("7 trips")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /More filters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Last 7 days" }));
    expect(trips()).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Last 30 days" }));
    expect(trips()).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "M-Pesa" }));
    expect(trips()).toHaveLength(2);
    expect(screen.getByText("2 trips")).toBeInTheDocument();
    expect(screen.getByLabelText("2 active")).toBeInTheDocument();
  });
  it("searches pickup and drop-off, and combines with status", () => {
    mount("/activity");
    fireEvent.change(screen.getByLabelText("Search trips"), { target: { value: "westlands" } });
    expect(trips()).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Cancelled" }));
    expect(trips()).toHaveLength(1);
  });
  it("shows an empty state with a clear action, and clears everything", () => {
    mount("/activity");
    fireEvent.change(screen.getByLabelText("Search trips"), { target: { value: "zzzz" } });
    expect(screen.getByText("No trips match")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(trips()).toHaveLength(7);
    expect(screen.getByLabelText("Search trips")).toHaveValue("");
  });
  it("keeps filters in the URL and ignores junk params", () => {
    mount("/activity?status=cancelled&period=bogus&pay=<script>");
    expect(trips()).toHaveLength(2); // status honoured, invalid values fall back to defaults
    expect(screen.getByRole("button", { name: "Cancelled" })).toHaveAttribute("aria-pressed", "true");
  });
  it("opens the advanced panel when a URL filter is active", () => {
    mount("/activity?period=7");
    expect(screen.getByRole("group", { name: "More filters" })).toBeInTheDocument();
    expect(trips()).toHaveLength(4);
  });
});

describe("saved places", () => {
  const addPlace = (kindBtn: string, name: string, address: string) => {
    fireEvent.click(screen.getByRole("button", { name: kindBtn }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: name } });
    fireEvent.change(screen.getByLabelText("Address"), { target: { value: address } });
    fireEvent.click(screen.getByRole("button", { name: "Save place" }));
  };
  it("starts empty with an add action", () => {
    mount("/places", "passenger");
    expect(screen.getByText("No saved places yet")).toBeInTheDocument();
    expect(screen.getByText(/Saved on this device only/)).toBeInTheDocument();
  });
  it("validates the form", () => {
    mount("/places/new", "passenger");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save place" }));
    expect(screen.getByText("Enter a name")).toBeInTheDocument();
    expect(screen.getByText("Enter an address")).toBeInTheDocument();
  });
  it("adds a place, persists it on-device, and lists it", () => {
    mount("/places/new", "passenger");
    addPlace("Home", "Home", "Lavington, Nairobi");
    expect(screen.getByText("Lavington, Nairobi")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("elego.places.v1")!)).toHaveLength(1);
  });
  it("allows only one Home", () => {
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "home", name: "Home", address: "Somewhere" }]));
    places._reset();
    mount("/places/new", "passenger");
    addPlace("Home", "Home", "Other address");
    expect(screen.getByText("You already have a home place")).toBeInTheDocument();
  });
  it("edits a place", () => {
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "work", name: "Work", address: "Old St" }]));
    places._reset();
    mount("/places", "passenger");
    fireEvent.click(screen.getByRole("link", { name: "Edit Work" }));
    fireEvent.change(screen.getByLabelText("Address"), { target: { value: "New St" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("New St")).toBeInTheDocument();
  });
  it("asks before deleting, and cancel keeps the place", () => {
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "other", name: "Gym", address: "Ngong Rd" }]));
    places._reset();
    mount("/places", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Delete Gym" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Ngong Rd")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete Gym" }));
    const confirmBtn = within(screen.getByRole("alertdialog")).getByRole("button", { name: "Delete" });
    expect(confirmBtn).toHaveClass("btn--danger");
    expect(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" })).not.toHaveClass("btn--danger");
    fireEvent.click(confirmBtn);
    expect(screen.queryByText("Ngong Rd")).not.toBeInTheDocument();
    expect(screen.getByText("No saved places yet")).toBeInTheDocument();
  });
  it("tapping a place starts a ride to it", () => {
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "other", name: "Gym", address: "Ngong Rd" }]));
    places._reset();
    mount("/places", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Ride to Gym/ }));
    expect(screen.getByRole("heading", { name: "Confirm pickup" })).toBeInTheDocument();
  });
  it("shows saved places in destination search", () => {
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "home", name: "Home", address: "Lavington" }]));
    places._reset();
    mount("/destination", "passenger");
    expect(screen.getByText("Saved places")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Home/ }));
    expect(screen.getByLabelText("Destination")).toHaveValue("Lavington");
  });
  it("ignores corrupt storage", () => {
    localStorage.setItem("elego.places.v1", "{not json");
    places._reset();
    mount("/places", "passenger");
    expect(screen.getByText("No saved places yet")).toBeInTheDocument();
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "x", kind: "evil", name: "<b>", address: "a" }, { nope: 1 }]));
    places._reset();
    expect(places.list()).toHaveLength(0);
  });
  it("signing out clears saved places from the device", () => {
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "a", kind: "other", name: "Gym", address: "Ngong Rd" }]));
    places._reset();
    mount("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Sign out/ }));
    expect(localStorage.getItem("elego.places.v1")).toBeNull();
  });
  it("account links to saved places for passengers but not drivers", () => {
    const a = mount("/account", "passenger");
    expect(screen.getByRole("button", { name: /Saved places/ })).toBeInTheDocument();
    a.unmount();
    mount("/account", "driver");
    expect(screen.queryByRole("button", { name: /Saved places/ })).not.toBeInTheDocument();
  });
  it("unknown place id shows not-found", () => {
    mount("/places/zzz/edit", "passenger");
    expect(screen.getByText("Place not found")).toBeInTheDocument();
  });
});

describe("dark home & home shortcuts", () => {
  it("uses the dedicated dark layout in dark theme", () => {
    localStorage.setItem("elego.theme", "dark");
    mount("/home", "passenger");
    expect(screen.getByRole("region", { name: "Saved places" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Map preview" })).toBeInTheDocument();
    expect(screen.queryByText("Recent destination")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Enter your destination/ })).toBeInTheDocument();
  });
  it("keeps the light layout (recent destination) in light theme", () => {
    localStorage.setItem("elego.theme", "light");
    mount("/home", "passenger");
    expect(screen.getByText("Recent destination")).toBeInTheDocument();
  });
  it("dark Home shortcut opens 'add place' when unset", () => {
    localStorage.setItem("elego.theme", "dark");
    mount("/home", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Set Home address" }));
    expect(screen.getByRole("heading", { name: "New place" })).toBeInTheDocument();
  });
  it("dark Work shortcut starts a ride to the saved address", () => {
    localStorage.setItem("elego.theme", "dark");
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "w", kind: "work", name: "Work", address: "Westlands Road" }]));
    places._reset();
    mount("/home", "passenger");
    fireEvent.click(screen.getByRole("button", { name: "Work: Westlands Road" }));
    expect(screen.getByRole("heading", { name: "Confirm pickup" })).toBeInTheDocument();
  });
  it("light home shortcuts show the saved address", () => {
    localStorage.setItem("elego.theme", "light");
    localStorage.setItem("elego.places.v1", JSON.stringify([{ id: "h", kind: "home", name: "Home", address: "Lavington" }]));
    places._reset();
    mount("/home", "passenger");
    expect(screen.getByText("Lavington")).toBeInTheDocument();
  });
});
