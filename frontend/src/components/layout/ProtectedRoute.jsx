import { Navigate, useLocation } from "react-router-dom";
import { getUser } from "../../lib/session";

export default function ProtectedRoute({ roles, children }) {
  const user = getUser();
  const location = useLocation();

  if (!user || !localStorage.getItem("token")) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}
