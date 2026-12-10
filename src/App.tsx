import { Navigate, Route, Routes } from "react-router-dom";
import { ForgotPassword, Login, Onboarding, Register, ResetPassword, VerifyOtp, Welcome } from "./screens/Auth";
import { Account } from "./screens/Account";
import { Activity, Receipt } from "./screens/Activity";
import { Notifications } from "./screens/Notifications";
import { EditProfile, Help, Security } from "./screens/Profile";
import {
  ChooseRide, ConfirmPickup, DestinationSearch, FindingDriver, LiveTracking, PassengerHome,
  RateRide, ScheduleRide, SelectPayment, TripComplete,
} from "./screens/Passenger";
import { LaunchOverlay, LaunchRedirect } from "./splash/Launch";
import { EmptyState } from "./ui/components";
import { RequireRole } from "./auth/AuthContext";
import { ConfirmTransaction, Deposit, PaymentHistory, PaymentSuccess, WalletHome, Withdraw } from "./screens/Wallet";
import { DriverActiveRide, DriverDashboard, DriverEarnings, DriverPickup, DriverRequest } from "./screens/Driver";

// Screens not yet built render an explicit "not built" state rather than fake content.
const NotBuilt = ({ name }: { name: string }) => (
  <main className="screen"><EmptyState title={name} body="This screen has not been implemented yet." /></main>
);

export default function App() {
  return (
    <div className="app-shell">
      <LaunchOverlay />
      <Routes>
        <Route path="/" element={<LaunchRedirect />} />
        <Route path="/splash" element={<LaunchRedirect />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home" element={<PassengerHome />} />
        <Route path="/destination" element={<DestinationSearch />} />
        <Route path="/pickup" element={<ConfirmPickup />} />
        <Route path="/choose-ride" element={<ChooseRide />} />
        <Route path="/schedule" element={<ScheduleRide />} />
        <Route path="/payment-method" element={<SelectPayment />} />
        <Route path="/finding-driver" element={<FindingDriver />} />
        <Route path="/ride/tracking" element={<LiveTracking />} />
        <Route path="/ride/complete" element={<TripComplete />} />
        <Route path="/ride/rate" element={<RateRide />} />
        <Route path="/account" element={<Account />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/receipt" element={<Receipt />} />
        <Route path="/receipt/:id" element={<Receipt />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile/edit" element={<EditProfile />} />
        <Route path="/security" element={<Security />} />
        <Route path="/help" element={<Help />} />
        <Route path="/wallet" element={<WalletHome />} />
        <Route path="/wallet/deposit" element={<Deposit />} />
        <Route path="/wallet/withdraw" element={<Withdraw />} />
        <Route path="/wallet/confirm" element={<ConfirmTransaction />} />
        <Route path="/wallet/success" element={<PaymentSuccess />} />
        <Route path="/wallet/history" element={<PaymentHistory />} />
        <Route path="/driver" element={<RequireRole role="driver"><DriverDashboard /></RequireRole>} />
        <Route path="/driver/request" element={<RequireRole role="driver"><DriverRequest /></RequireRole>} />
        <Route path="/driver/pickup" element={<RequireRole role="driver"><DriverPickup /></RequireRole>} />
        <Route path="/driver/active" element={<RequireRole role="driver"><DriverActiveRide /></RequireRole>} />
        <Route path="/driver/earnings" element={<RequireRole role="driver"><DriverEarnings /></RequireRole>} />
        {["payout-history"].map((p) => (
          <Route key={p} path={`/${p}`} element={<NotBuilt name={p} />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
