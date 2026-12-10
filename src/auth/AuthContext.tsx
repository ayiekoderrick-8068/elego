import { createContext, useContext, type ReactNode } from "react";
import { EmptyState } from "../ui/components";

export type Role = "passenger" | "driver";
/**
 * UI-level role gate ONLY. There is no auth backend yet, so nobody is signed in by default and
 * driver routes are denied. Real authorization MUST be enforced server-side on every driver API.
 * Role can be pre-set for local previews with VITE_PREVIEW_ROLE (honoured in dev builds only).
 */
const Ctx = createContext<{ role: Role | null }>({ role: null });

export function AuthProvider({ children, initialRole = null }: { children: ReactNode; initialRole?: Role | null }) {
  return <Ctx.Provider value={{ role: initialRole }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);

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
