import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { BookingProvider } from "../booking/BookingContext";
import { AuthProvider, type Role } from "../auth/AuthContext";
import { WalletProvider } from "../payments/WalletContext";
import { resetSplashForTests } from "../splash/launch";
import { ThemeProvider } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";
import { places } from "../places/store";
import { contacts } from "../safety/contacts";
import { paymentPrefs } from "../payments/preferences";
import { MessagingProvider, type ChatData, type MessageService } from "../messages/service";

beforeEach(() => { localStorage.clear(); places._reset(); contacts._reset(); paymentPrefs._reset(); resetSplashForTests(true); });

const chat = (over: Partial<ChatData> = {}): ChatData => ({
  open: true, other: "Dina Driver",
  messages: [
    { id: "m1", from: "them", text: "On my way", createdAt: Date.now() - 60_000 },
    { id: "m2", from: "me", text: "Great, thanks", createdAt: Date.now() - 30_000, clientId: "c-old" },
  ], ...over,
});
function mountChat(svc: MessageService, role: Role = "passenger") {
  return render(
    <ThemeProvider><ToastProvider><AuthProvider initialRole={role}><WalletProvider><BookingProvider>
      <MessagingProvider service={svc}><MemoryRouter initialEntries={["/messages"]}><App /></MemoryRouter></MessagingProvider>
    </BookingProvider></WalletProvider></AuthProvider></ToastProvider></ThemeProvider>,
  );
}
const typeAndSend = (text: string) => {
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
};

describe("trip chat with a connected messaging service", () => {
  it("shows the server's conversation and the other person's name, with no sample chat", async () => {
    mountChat({ send: async () => ({ ok: true, data: undefined }), list: async () => ({ ok: true, data: chat() }) });
    expect(await screen.findByText("On my way")).toBeInTheDocument();
    expect(screen.getByText("Great, thanks")).toBeInTheDocument();
    expect(screen.getByRole("log", { name: /Conversation with Dina Driver/ })).toBeInTheDocument();
    expect(screen.queryByText(/Sample conversation/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Brian|Mercy/)).not.toBeInTheDocument();
  });

  it("is closed, with no composer, when there is no active trip", async () => {
    mountChat({ send: async () => ({ ok: true, data: undefined }), list: async () => ({ ok: true, data: chat({ open: false, other: null, messages: [] }) }) });
    expect(await screen.findByText("No active chat")).toBeInTheDocument();
    expect(screen.queryByLabelText("Message")).not.toBeInTheDocument();
  });

  it("shows the server error instead of a pretend conversation", async () => {
    mountChat({ send: async () => ({ ok: true, data: undefined }), list: async () => ({ ok: false, message: "Can't reach the server." }) });
    expect(await screen.findByText("Couldn't load messages")).toBeInTheDocument();
  });

  it("sends the trimmed text with a client id, and marks it Sent only after the server confirms", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const send = vi.fn(async (_r: { text: string; clientId?: string }) => { await gate; return { ok: true as const, data: undefined }; });
    const list = vi.fn(async () => ({ ok: true as const, data: chat({ messages: [] }) }));
    mountChat({ send, list });
    await screen.findByLabelText("Message");
    typeAndSend("  I'm at the gate  ");
    expect(await screen.findByText(/Sending…/)).toBeInTheDocument();
    expect(screen.queryByText(/· Sent/)).not.toBeInTheDocument();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].text).toBe("I'm at the gate");
    expect(send.mock.calls[0][0].clientId).toMatch(/^c-/);
    // The server now returns it, as a real saved message of mine.
    list.mockResolvedValue({ ok: true, data: chat({ messages: [{ id: "s1", from: "me", text: "I'm at the gate", createdAt: Date.now(), clientId: send.mock.calls[0][0].clientId }] }) });
    release();
    await waitFor(() => expect(screen.getByText(/· Sent/)).toBeInTheDocument());
    expect(screen.getAllByText("I'm at the gate")).toHaveLength(1); // not shown twice
    expect(screen.queryByText(/Sending…/)).not.toBeInTheDocument();
  });

  it("shows a failed send honestly and retries with the SAME client id so it can't be saved twice", async () => {
    const send = vi.fn()
      .mockResolvedValueOnce({ ok: false, message: "Can't reach the server." })
      .mockResolvedValueOnce({ ok: true, data: undefined });
    mountChat({ send, list: async () => ({ ok: true, data: chat({ messages: [] }) }) });
    await screen.findByLabelText("Message");
    typeAndSend("hello");
    expect(await screen.findByText(/Not sent\. Can't reach the server\./)).toBeInTheDocument();
    expect(screen.queryByText(/· Sent/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(send.mock.calls[1][0].clientId).toBe(send.mock.calls[0][0].clientId);
    await waitFor(() => expect(screen.queryByText(/Not sent/)).not.toBeInTheDocument());
  });

  it("quick replies send real messages through the service", async () => {
    const send = vi.fn(async (_r: { text: string; clientId?: string }) => ({ ok: true as const, data: undefined }));
    mountChat({ send, list: async () => ({ ok: true, data: chat({ messages: [] }) }) });
    await screen.findByLabelText("Message");
    const quick = screen.getByRole("group", { name: "Quick replies" }).querySelector("button")!;
    fireEvent.click(quick);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0].text).toBe(quick.textContent);
  });

  it("without a list the labelled sample conversation stays and sending says it isn't connected", async () => {
    mountChat({ send: async () => ({ ok: false, message: "Messaging isn't connected yet. Your message was not sent." }) });
    expect(screen.getByText(/Sample conversation/)).toBeInTheDocument();
    typeAndSend("hi");
    expect(await screen.findByText(/Not sent\./)).toBeInTheDocument();
  });
});
