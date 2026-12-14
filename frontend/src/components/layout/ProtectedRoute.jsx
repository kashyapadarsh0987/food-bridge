import { Navigate, useLocation } from "react-router-dom";
import { getUser } from "../../lib/session";

export default function ProtectedRoute({ roles, children }) {
  const user = getUser();
  const location = useLocation();

  if (!user || !localStorage.getItem("token")) {
    // Admin pages send people to the admin login.
    const login = location.pathname.startsWith("/admin") ? "/admin/login" : "/login";
    return <Navigate to={login} replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
