import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ToastProvider from "./components/ui/ToastProvider";
import LanguageProvider from "./i18n/LanguageProvider";
import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Donations from "./pages/Donations";
import MyRequests from "./pages/MyRequests";
import Dashboard from "./pages/Dashboard";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminVerifications from "./pages/admin/AdminVerifications";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminDonations from "./pages/admin/AdminDonations";
import AdminRequests from "./pages/admin/AdminRequests";
import AdminRatings from "./pages/admin/AdminRatings";
import { getUser } from "./lib/session";

// Admins have their own dashboard under /admin.
function HomeDashboard() {
  return getUser()?.role === "admin" ? <Navigate to="/admin" replace /> : <Dashboard />;
}

const adminPages = [
  ["/admin", AdminOverview],
  ["/admin/verifications", AdminVerifications],
  ["/admin/users", AdminUsers],
  ["/admin/donations", AdminDonations],
  ["/admin/requests", AdminRequests],
  ["/admin/ratings", AdminRatings],
];

function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/admin/login" element={<Login admin />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<HomeDashboard />} />
              <Route path="/donations" element={<Donations />} />
              <Route
                path="/my-requests"
                element={
                  <ProtectedRoute roles={["receiver"]}>
                    <MyRequests />
                  </ProtectedRoute>
                }
              />
              {adminPages.map(([path, Page]) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <ProtectedRoute roles={["admin"]}>
                      <Page />
                    </ProtectedRoute>
                  }
                />
              ))}
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </LanguageProvider>
  );
}

export default App;
