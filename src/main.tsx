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
import { WalletProvider } from "./payments/WalletContext";
import { createHttpAuthService } from "./auth/http";
import { RideProvider } from "./rides/service";
import { createHttpRideService } from "./rides/http";
import { DriverProvider } from "./driver/service";
import { createHttpDriverService } from "./driver/http";
import { MessagingProvider } from "./messages/service";
import { createHttpMessageService } from "./messages/http";
import { SyncProvider } from "./sync/SyncProvider";
import { createHttpSyncService } from "./sync/http";

// API base: same-origin "/api" (Vite proxies it to the server in dev); set VITE_API_URL for a hosted server.
const authService = createHttpAuthService(import.meta.env.VITE_API_URL ?? "/api");
const rideService = createHttpRideService(import.meta.env.VITE_API_URL ?? "/api");
const driverService = createHttpDriverService(import.meta.env.VITE_API_URL ?? "/api");
const messageService = createHttpMessageService(import.meta.env.VITE_API_URL ?? "/api");
const syncService = createHttpSyncService(import.meta.env.VITE_API_URL ?? "/api");
const previewRole = (import.meta.env.DEV ? import.meta.env.VITE_PREVIEW_ROLE : undefined) as Role | undefined;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider initialRole={previewRole ?? null} service={authService}><SyncProvider service={syncService}><WalletProvider><BookingProvider><RideProvider service={rideService}><DriverProvider service={driverService}><MessagingProvider service={messageService}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </MessagingProvider></DriverProvider></RideProvider></BookingProvider></WalletProvider></SyncProvider></AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
