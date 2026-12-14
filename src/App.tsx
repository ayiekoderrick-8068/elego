import { YourData } from "./screens/YourData";
import { Navigate, Route, Routes } from "react-router-dom";
import { ForgotPassword, Login, Onboarding, Register, ResetPassword, VerifyOtp, Welcome } from "./screens/Auth";
import { Account } from "./screens/Account";
import { Activity, Receipt } from "./screens/Activity";
import { DriverRatings } from "./screens/Ratings";
import { Safety } from "./screens/Safety";
import { CancelRide } from "./screens/CancelRide";
import { PaymentMethods } from "./screens/PaymentMethods";
import { PromoCodes } from "./screens/Promo";
import { DriverVehicle } from "./screens/Vehicle";
import { DriverTripDetail, DriverTrips } from "./screens/DriverTrips";
import { PayoutDetail, PayoutHistory } from "./screens/Payouts";
import { Messages } from "./screens/Messages";
import { PlaceForm, SavedPlaces } from "./screens/Places";
import { Notifications } from "./screens/Notifications";
import { EditProfile, Help, Security } from "./screens/Profile";
import {
  ChooseRide, ConfirmPickup, DestinationSearch, FindingDriver, LiveTracking, PassengerHome,
  RateRide, ScheduleRide, SelectPayment, TripComplete,
} from "./screens/Passenger";
import { LaunchOverlay, LaunchRedirect } from "./splash/Launch";
import { RequireRole } from "./auth/AuthContext";
import { ConfirmTransaction, Deposit, PaymentHistory, PaymentSuccess, WalletHome, Withdraw } from "./screens/Wallet";
import { DriverActiveRide, DriverDashboard, DriverEarnings, DriverEarningsDay, DriverPickup, DriverRequest } from "./screens/Driver";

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
        <Route path="/payment-methods" element={<PaymentMethods />} />
        <Route path="/promo" element={<PromoCodes />} />
        <Route path="/payment-method" element={<SelectPayment />} />
        <Route path="/finding-driver" element={<FindingDriver />} />
        <Route path="/ride/tracking" element={<LiveTracking />} />
        <Route path="/ride/cancel" element={<CancelRide />} />
        <Route path="/ride/complete" element={<TripComplete />} />
        <Route path="/ride/rate" element={<RateRide />} />
        <Route path="/account" element={<Account />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/receipt" element={<Receipt />} />
        <Route path="/receipt/:id" element={<Receipt />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/places" element={<SavedPlaces />} />
        <Route path="/places/new" element={<PlaceForm />} />
        <Route path="/places/:id/edit" element={<PlaceForm />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile/edit" element={<EditProfile />} />
        <Route path="/security" element={<Security />} />
        <Route path="/account/data" element={<YourData />} />
        <Route path="/safety" element={<Safety />} />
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
        <Route path="/driver/vehicle" element={<RequireRole role="driver"><DriverVehicle /></RequireRole>} />
        <Route path="/driver/ratings" element={<RequireRole role="driver"><DriverRatings /></RequireRole>} />
        <Route path="/driver/trips" element={<RequireRole role="driver"><DriverTrips /></RequireRole>} />
        <Route path="/driver/trips/:id" element={<RequireRole role="driver"><DriverTripDetail /></RequireRole>} />
        <Route path="/driver/earnings/:day" element={<RequireRole role="driver"><DriverEarningsDay /></RequireRole>} />
        <Route path="/payout-history" element={<RequireRole role="driver"><PayoutHistory /></RequireRole>} />
        <Route path="/payout-history/:id" element={<RequireRole role="driver"><PayoutDetail /></RequireRole>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
