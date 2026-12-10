import { Navigate, Route, Routes } from "react-router-dom";
import { Welcome, Login } from "./screens/Auth";
import { Account } from "./screens/Account";
import {
  ChooseRide, ConfirmPickup, DestinationSearch, FindingDriver, LiveTracking, PassengerHome,
  RateRide, ScheduleRide, SelectPayment, TripComplete,
} from "./screens/Passenger";
import { EmptyState } from "./ui/components";

// Screens not yet built render an explicit "not built" state rather than fake content.
const NotBuilt = ({ name }: { name: string }) => (
  <main className="screen"><EmptyState title={name} body="This screen has not been implemented yet." /></main>
);

export default function App() {
  return (
    <div className="app-shell">
      <Routes>
        <Route path="/" element={<Welcome />} />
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
        {["register", "forgot-password", "activity", "wallet", "notifications", "receipt"].map((p) => (
          <Route key={p} path={`/${p}`} element={<NotBuilt name={p} />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
