import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { useAuth } from "../auth/AuthContext";
import { contacts } from "../safety/contacts";
import { places } from "../places/store";
import { useToast } from "../ui/Toast";
import { startSync, type Syncable } from "./manager";
import type { SyncService } from "./service";

const targets: Syncable[] = [
  { key: "places", get: places.list, replaceAll: places.replaceAll, clear: places.clear, onChange: places.onChange },
  { key: "contacts", get: contacts.list, replaceAll: contacts.replaceAll, clear: contacts.clear, onChange: contacts.onChange },
];

const LABEL = { places: "saved places", contacts: "trusted contacts" } as const;

const Active = createContext(false);
/** True while lists are being kept in step with the signed-in account (a sync service exists and someone is signed in). */
export const useSyncActive = () => useContext(Active);

/** Keeps saved places and trusted contacts in step with the server while someone is signed in. */
export function SyncProvider({ service, children }: { service?: SyncService; children: ReactNode }) {
  const { role } = useAuth();
  const toast = useToast();
  const say = useRef(toast);
  say.current = toast;
  useEffect(() => {
    if (!service || !role) return;
    return startSync(service, targets, { onConflict: (key) => say.current(`Your ${LABEL[key]} were updated from another device.`) });
  }, [service, role]);
  return <Active.Provider value={!!service && !!role}>{children}</Active.Provider>;
}
