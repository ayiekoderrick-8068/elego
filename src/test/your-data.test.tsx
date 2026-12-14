import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/download", () => ({ saveFile: vi.fn() }));

import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, type Role } from "../auth/AuthContext";
import { unavailableAuthService, type AuthService } from "../auth/service";
import { WalletProvider } from "../payments/WalletContext";
import { resetSplashForTests } from "../splash/launch";
import { ThemeProvider } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";
import { paymentPrefs } from "../payments/preferences";
import { saveFile } from "../lib/download";

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

function mountAt(path: string, role: Role | null, auth: Partial<AuthService> = {}) {
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role} service={{ ...unavailableAuthService, ...auth }}><WalletProvider><BookingProvider>
      <MemoryRouter initialEntries={[path]}><App /></MemoryRouter>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}
const typePw = (label: RegExp | string, v: string) => fireEvent.change(screen.getAllByLabelText(label).at(-1)!, { target: { value: v } });

describe("your data & privacy", () => {
  it("is reachable from Account for signed-in people (both roles), not shown to signed-out visitors", () => {
    const a = mountAt("/account", "passenger");
    fireEvent.click(screen.getByRole("button", { name: /Your data & privacy/ }));
    expect(screen.getByRole("heading", { name: /Your data & privacy/ })).toBeInTheDocument();
    a.unmount();
    mountAt("/account", "driver");
    expect(screen.getByRole("button", { name: /Your data & privacy/ })).toBeInTheDocument();
  });
  it("asks signed-out visitors to sign in", () => {
    mountAt("/account/data", null);
    expect(screen.getByText("Sign in required")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download my data" })).not.toBeInTheDocument();
  });

  describe("download", () => {
    it("needs a password before it asks the server", async () => {
      const exportData = vi.fn();
      mountAt("/account/data", "passenger", { exportData });
      fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
      expect(await screen.findByText("Enter your password to continue")).toBeInTheDocument();
      expect(exportData).not.toHaveBeenCalled();
    });
    it("saves the file only after the server returns it", async () => {
      const exportData = vi.fn(async (_r: { password: string }) => ({ ok: true as const, data: { filename: "elego-data-2026-12-14.json", contents: "{\"a\":1}" } }));
      mountAt("/account/data", "passenger", { exportData });
      typePw("Password", "secret-pass");
      fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
      await waitFor(() => expect(saveFile).toHaveBeenCalledWith("elego-data-2026-12-14.json", "{\"a\":1}"));
      expect(exportData).toHaveBeenCalledWith({ password: "secret-pass" });
      expect(await screen.findByText("Your data was downloaded.")).toBeInTheDocument();
    });
    it("shows the server's reason and saves nothing when it fails", async () => {
      mountAt("/account/data", "passenger", { exportData: async () => ({ ok: false, message: "Your password is incorrect." }) });
      typePw("Password", "nope-nope");
      fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
      expect(await screen.findByText("Your password is incorrect.")).toBeInTheDocument();
      expect(saveFile).not.toHaveBeenCalled();
      expect(screen.queryByText("Your data was downloaded.")).not.toBeInTheDocument();
    });
    it("says it isn't connected when there is no service, and saves nothing", async () => {
      mountAt("/account/data", "passenger");
      typePw("Password", "secret-pass");
      fireEvent.click(screen.getByRole("button", { name: "Download my data" }));
      expect(await screen.findByText(/aren't connected yet/)).toBeInTheDocument();
      expect(saveFile).not.toHaveBeenCalled();
    });
  });

  describe("delete account", () => {
    const open = () => fireEvent.click(screen.getByRole("button", { name: "Delete my account…" }));
    const confirm = (pw: string, word = "DELETE") => {
      const dlg = screen.getByRole("alertdialog");
      fireEvent.change(dlg.querySelector('input[type="password"]')!, { target: { value: pw } });
      fireEvent.change(dlg.querySelector('input[type="text"]')!, { target: { value: word } });
    };

    it("explains what is erased and what is kept before asking for anything", () => {
      mountAt("/account/data", "passenger");
      expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
      expect(screen.getByText(/Deleted user/)).toBeInTheDocument();
      expect(screen.getByText(/can't delete while a ride is in progress/)).toBeInTheDocument();
    });
    it("needs the password AND the typed word, and Cancel changes nothing", async () => {
      const deleteAccount = vi.fn();
      mountAt("/account/data", "passenger", { deleteAccount });
      open();
      const del = screen.getByRole("button", { name: "Delete forever" });
      expect(del).toBeDisabled();
      confirm("secret-pass", "delete me");
      expect(del).toBeDisabled();
      confirm("", "DELETE");
      expect(del).toBeDisabled();
      confirm("secret-pass", "delete"); // any capitalisation of the word is fine on a phone
      expect(del).toBeEnabled();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(deleteAccount).not.toHaveBeenCalled();
    });
    it("after the server confirms: says so, signs out, clears this device and lands on sign-in", async () => {
      places.add({ kind: "home", name: "Home", address: "Lavington" });
      const deleteAccount = vi.fn(async (_r: { password: string }) => ({ ok: true as const, data: undefined }));
      mountAt("/account/data", "passenger", { deleteAccount });
      open();
      confirm("secret-pass");
      fireEvent.click(screen.getByRole("button", { name: "Delete forever" }));
      await waitFor(() => expect(deleteAccount).toHaveBeenCalledWith({ password: "secret-pass" }));
      expect(await screen.findByText("Welcome back")).toBeInTheDocument();
      expect(places.list()).toEqual([]);
      expect(await screen.findByText("Your account was deleted.")).toBeInTheDocument();
    });
    it("when the server refuses it, says why, stays signed in and claims nothing", async () => {
      mountAt("/account/data", "passenger", { deleteAccount: async () => ({ ok: false, message: "You have a ride in progress. Finish or cancel it before deleting your account." }) });
      open();
      confirm("secret-pass");
      fireEvent.click(screen.getByRole("button", { name: "Delete forever" }));
      expect(await screen.findByText(/ride in progress/)).toBeInTheDocument();
      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      expect(screen.queryByText("Your account was deleted.")).not.toBeInTheDocument();
      expect(screen.queryByText("Welcome back")).not.toBeInTheDocument();
    });
    it("with no service it says it isn't connected and does not sign the person out", async () => {
      mountAt("/account/data", "passenger");
      open();
      confirm("secret-pass");
      fireEvent.click(screen.getByRole("button", { name: "Delete forever" }));
      expect(await screen.findByText(/aren't connected yet/)).toBeInTheDocument();
      expect(screen.queryByText("Welcome back")).not.toBeInTheDocument();
    });
  });
});
