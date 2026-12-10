import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { ThemeProvider, resolve } from "../theme/ThemeProvider";
import { ToastProvider } from "../ui/Toast";

const mount = (path: string) =>
  render(
    <ThemeProvider><ToastProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></ToastProvider></ThemeProvider>,
  );

beforeEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme; });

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
