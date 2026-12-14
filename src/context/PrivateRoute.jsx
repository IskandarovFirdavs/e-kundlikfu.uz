// context/PrivateRoute.jsx
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { useLanguage } from "./LanguageContext.jsx";
import { getHomePath } from "../utils/roles.js";

const PrivateRoute = ({ children, allowedRoles }) => {
  const { user, loading, isAuthenticated, authChecked, logoutReason } = useAuth();
  const location = useLocation();
  const { t } = useLanguage();

  // 1. Loading holati
  if (loading || !authChecked) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          backgroundColor: "#f5f5f5",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: "50px",
              height: "50px",
              border: "5px solid #f3f3f3",
              borderTop: "5px solid #3498db",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
              margin: "0 auto 20px",
            }}
          ></div>
          <p>{t("common.loading")}</p>
        </div>

        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // 2. Agar user authenticated bo'lmasa
  if (!isAuthenticated) {
    // After a manual logout the next user starts on their own home page.
    return (
      <Navigate to="/" state={logoutReason === "manual" ? null : { from: location }} replace />
    );
  }

  // 3. Role tekshirish (agar required bo'lsa)
  if (allowedRoles && user?.role) {
    const hasRequiredRole = allowedRoles.includes(user.role);

    if (!hasRequiredRole) {
      const redirectPath = getHomePath(user.role);
      return <Navigate to={redirectPath} replace />;
    }
  }

  return children;
};

export default PrivateRoute;
