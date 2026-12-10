import { Navigate, Route, Routes } from "react-router-dom";
import { Welcome, Login } from "./screens/Auth";
import { Account } from "./screens/Account";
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
        <Route path="/account" element={<Account />} />
        {["register", "forgot-password", "home", "activity", "wallet"].map((p) => (
          <Route key={p} path={`/${p}`} element={<NotBuilt name={p} />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
