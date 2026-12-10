import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { EmptyState } from "../ui/components";
import { unavailableAuthService, type AuthService, type Role } from "./service";

export type { Role };
/**
 * UI-level session + role gate ONLY. There is no auth backend yet, so nobody is signed in by default and
 * driver routes are denied. Real authorization MUST be enforced server-side on every API.
 * `initialRole` pre-sets a role for local previews (VITE_PREVIEW_ROLE, dev builds only) and tests.
 */
interface Ctx { role: Role | null; service: AuthService; signIn: (role: Role) => void; signOut: () => void }
const C = createContext<Ctx>({ role: null, service: unavailableAuthService, signIn: () => {}, signOut: () => {} });

export function AuthProvider({ children, initialRole = null, service = unavailableAuthService }: { children: ReactNode; initialRole?: Role | null; service?: AuthService }) {
  const [role, setRole] = useState<Role | null>(initialRole);
  const signIn = useCallback((r: Role) => setRole(r), []);
  const signOut = useCallback(() => setRole(null), []);
  const value = useMemo(() => ({ role, service, signIn, signOut }), [role, service, signIn, signOut]);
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
