import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, useAuth, type Role } from "../auth/AuthContext";
import { WalletProvider } from "../payments/WalletContext";
import { resetSplashForTests } from "../splash/launch";
import { ThemeProvider } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";
import { paymentPrefs } from "../payments/preferences";
import { SyncProvider } from "../sync/SyncProvider";
import type { PushResult, SyncService } from "../sync/service";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

function fakeSync(over: Partial<SyncService> = {}) {
  const push = vi.fn(async (_k: string, base: number, items: unknown[]): Promise<PushResult> => ({ status: "ok", owner: "u1", version: base + 1, items }));
  const svc: SyncService = { pull: async () => ({ status: "ok", owner: "u1", version: 0, items: [] }), push, ...over };
  return { svc, push };
}
function mountAt(path: string, role: Role | null, sync?: SyncService) {
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><SyncProvider service={sync}><WalletProvider><BookingProvider>
      <MemoryRouter initialEntries={[path]}><App /></MemoryRouter>
    </BookingProvider></WalletProvider></SyncProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}

describe("sync in the app", () => {
  it("places say they sync with the account while signed in, and stay 'this device only' otherwise", () => {
    const a = mountAt("/places", "passenger", fakeSync().svc);
    expect(screen.getByText(/Synced with your account when you're online/)).toBeInTheDocument();
    expect(screen.queryByText(/Saved on this device only/)).not.toBeInTheDocument();
    a.unmount();
    mountAt("/places", "passenger"); // no sync service connected
    expect(screen.getByText(/Saved on this device only/)).toBeInTheDocument();
    expect(screen.queryByText(/Synced with your account/)).not.toBeInTheDocument();
  });

  it("safety contacts use the same honest wording", () => {
    mountAt("/safety", "passenger", fakeSync().svc);
    expect(screen.getByText(/Synced with your account when you're online/)).toBeInTheDocument();
  });

  it("signed out means no syncing and no sync wording", () => {
    const { svc, push } = fakeSync();
    mountAt("/places", null, svc);
    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByText(/Synced with your account/)).not.toBeInTheDocument();
  });

  it("a place saved on this device is uploaded to the account", async () => {
    const { svc, push } = fakeSync();
    places.add({ kind: "home", name: "Home", address: "Lavington, Nairobi" }); // saved before accounts existed
    mountAt("/places", "passenger", svc);
    await waitFor(() => expect(push).toHaveBeenCalled(), { timeout: 3000 });
    expect(push.mock.calls[0][0]).toBe("places");
    expect(push.mock.calls[0][2]).toMatchObject([{ kind: "home", name: "Home" }]);
  });

  it("signing out clears the device WITHOUT wiping the server copy", async () => {
    const { svc, push } = fakeSync({ pull: async () => ({ status: "ok", owner: "u1", version: 2, items: [{ id: "p1", kind: "home", name: "Home", address: "Lavington" }] }) });
    function Out() { const { signOut } = useAuth(); return <button onClick={signOut}>out</button>; }
    render(
      <ThemeProvider><ToastProvider><AuthProvider initialRole="passenger"><SyncProvider service={svc}><Out /></SyncProvider></AuthProvider></ToastProvider></ThemeProvider>,
    );
    await waitFor(() => expect(places.list()).toHaveLength(1)); // pulled from the server
    fireEvent.click(screen.getByText("out"));
    expect(places.list()).toEqual([]); // gone from this device
    await new Promise((r) => setTimeout(r, 1200)); // longer than the push debounce
    expect(push).not.toHaveBeenCalled(); // and nothing was pushed to the server
  });
});
