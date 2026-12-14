import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { EmptyState } from "../ui/components";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";
import { paymentPrefs } from "../payments/preferences";
import { unavailableAuthService, type AuthService, type Role } from "./service";

export type { Role };
/**
 * UI-level session + role gate ONLY. There is no auth backend yet, so nobody is signed in by default and
 * driver routes are denied. Real authorization MUST be enforced server-side on every API.
 * `initialRole` pre-sets a role for local previews (VITE_PREVIEW_ROLE, dev builds only) and tests.
 */
interface Ctx { role: Role | null; ready: boolean; service: AuthService; signIn: (role: Role) => void; signOut: () => void }
const C = createContext<Ctx>({ role: null, ready: true, service: unavailableAuthService, signIn: () => {}, signOut: () => {} });

export function AuthProvider({ children, initialRole = null, service = unavailableAuthService }: { children: ReactNode; initialRole?: Role | null; service?: AuthService }) {
  const [role, setRole] = useState<Role | null>(initialRole);
  // `ready` = the cold-launch session check has finished (immediately true when the service can't restore).
  const [ready, setReady] = useState(() => initialRole !== null || !service.restoreSession);
  useEffect(() => {
    if (ready || !service.restoreSession) return;
    let live = true;
    service.restoreSession().then((r) => {
      if (!live) return;
      if (r.ok && r.data) setRole(r.data.role);
      setReady(true);
    }).catch(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [ready, service]);
  const signIn = useCallback((r: Role) => setRole(r), []);
  const signOut = useCallback(() => {
    places.clear(); contacts.clear(); paymentPrefs.clear(); setRole(null);
    void service.signOut?.().catch(() => {}); // end the server session too
  }, [service]);
  const value = useMemo(() => ({ role, ready, service, signIn, signOut }), [role, ready, service, signIn, signOut]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export const useAuth = () => useContext(C);

export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { role: current } = useAuth();
  if (current !== role) {
    return (
      <main className="screen">
        <EmptyState title="Driver access required" body={`Sign in with a ${role} account to view this screen.`} />
      </main>
    );
  }
  return <>{children}</>;
}
