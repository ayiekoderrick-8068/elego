import { createContext, useContext, type ReactNode } from "react";
import type { Result } from "../auth/service";

/**
 * Messaging boundary. No messaging backend exists, so the default service reports "unavailable":
 * the UI never shows a message as sent/delivered unless a real service confirms it.
 * A real implementation must authenticate the sender and only allow the two parties of an active trip.
 */
export interface MessageService {
  send(req: { text: string }): Promise<Result>;
}
export const unavailableMessageService: MessageService = {
  send: async () => ({ ok: false, message: "Messaging isn't connected yet. Your message was not sent." }),
};
const C = createContext<MessageService>(unavailableMessageService);
export const MessagingProvider = ({ service, children }: { service: MessageService; children: ReactNode }) => <C.Provider value={service}>{children}</C.Provider>;
export const useMessaging = () => useContext(C);
