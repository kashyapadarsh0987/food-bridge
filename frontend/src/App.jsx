import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ToastProvider from "./components/ui/ToastProvider";
import LanguageProvider from "./i18n/LanguageProvider";
import AppLayout from "./components/layout/AppLayout";
import ProtectedRoute from "./components/layout/ProtectedRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Donations from "./pages/Donations";
import Admin from "./pages/Admin";
import MyRequests from "./pages/MyRequests";
import Dashboard from "./pages/Dashboard";

function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/donations" element={<Donations />} />
              <Route
                path="/my-requests"
                element={
                  <ProtectedRoute roles={["receiver"]}>
                    <MyRequests />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={["admin"]}>
                    <Admin />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </LanguageProvider>
  );
}

export default App;
