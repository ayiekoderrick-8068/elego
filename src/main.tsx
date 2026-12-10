import "@fontsource-variable/inter";
import "./styles/base.css";
import "./styles/ui.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ThemeProvider } from "./theme/ThemeProvider";
import { ToastProvider } from "./ui/Toast";
import { BookingProvider } from "./booking/BookingContext";
import { AuthProvider, type Role } from "./auth/AuthContext";

const previewRole = (import.meta.env.DEV ? import.meta.env.VITE_PREVIEW_ROLE : undefined) as Role | undefined;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider initialRole={previewRole ?? null}><BookingProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </BookingProvider></AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
