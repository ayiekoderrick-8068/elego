import { createContext, useContext, type ReactNode } from "react";
import type { Result } from "../auth/service";

/**
 * Messaging boundary. With no service the default reports "unavailable": the UI never shows a message as
 * sent/delivered unless a real service confirms it. A real implementation must authenticate the sender and only
 * allow the two parties of an active trip. `list` is optional: without it the screen shows a labelled sample chat.
 */
export interface ChatMessage { id: string; from: "me" | "them"; text: string; createdAt: number; /** set on your own messages */ clientId?: string | null }
export interface ChatData { open: boolean; other: string | null; messages: ChatMessage[] }

export interface MessageService {
  /** `clientId` lets the server recognise a retry of a message it already saved. */
  send(req: { text: string; clientId?: string }): Promise<Result>;
  /** The conversation for the caller's active trip. */
  list?(): Promise<Result<ChatData>>;
}
export const unavailableMessageService: MessageService = {
  send: async () => ({ ok: false, message: "Messaging isn't connected yet. Your message was not sent." }),
};
const C = createContext<MessageService>(unavailableMessageService);
export const MessagingProvider = ({ service, children }: { service: MessageService; children: ReactNode }) => <C.Provider value={service}>{children}</C.Provider>;
export const useMessaging = () => useContext(C);
