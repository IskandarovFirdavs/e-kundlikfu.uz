import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { useState, useEffect, lazy, Suspense } from "react";
import { lightTheme, darkTheme } from "./styles/theme.js";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import PrivateRoute from "./context/PrivateRoute.jsx";
import Navbar from "./layout/Navbar.jsx";
import AppWrapper from "./styles/WeatherBackground.jsx";

// Pages (each one is loaded when it is opened first)
import Login from "./auth/Login.jsx";
const Faculties = lazy(() => import("./pages/Faculties.jsx"));
const Directions = lazy(() => import("./pages/Directions.jsx"));
const Departments = lazy(() => import("./pages/Departments.jsx"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard.jsx"));
const StudentDetail = lazy(() => import("./pages/StudentDetail.jsx"));
const StudentReportDetail = lazy(() => import("./pages/StudentReportDetail.jsx"));
const StudentPractiseCreate = lazy(() => import("./pages/StudentPractiseCreate.jsx"));
const StudentFinalReport = lazy(() => import("./pages/StudentFinalReport.jsx"));
const FinalReports = lazy(() => import("./pages/FinalReports.jsx"));
const FinalReportDetail = lazy(() => import("./pages/FinalReportDetail.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));
const VerifyReport = lazy(() => import("./pages/VerifyReport.jsx"));
const Students = lazy(() => import("./pages/Students.jsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const Groups = lazy(() => import("./pages/Groups.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));

import { ROLES } from "./constants/roles.js";
import { getHomePath } from "./utils/roles.js";
import { DASHBOARD_ROLES, DASHBOARD_PATH } from "./utils/dashboard.js";
import { LanguageProvider, useLanguage } from "./context/LanguageContext.jsx";

const ADMINS = [ROLES.ADMIN, ROLES.SUPER_USER];
const RECTORS = [ROLES.RECTOR, ROLES.VICE_RECTOR];
const DEANS = [ROLES.DEAN, ROLES.DEPUTY_DEAN];
const STRUCTURE_VIEWERS = [...ADMINS, ...RECTORS, ...DEANS];
const DEPARTMENT_VIEWERS = [...STRUCTURE_VIEWERS, ROLES.HEAD_OF_DEPARTMENT];
const STAFF = [...DEPARTMENT_VIEWERS, ROLES.TEACHER];

function PageFallback({ text }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "80px 20px", opacity: 0.7 }}>
      {text}
    </div>
  );
}

function readTheme() {
  try {
    return localStorage.getItem("preferredTheme") === "dark";
  } catch {
    return false;
  }
}

function AppContent() {
  const [dark, setDark] = useState(readTheme);

  const { t } = useLanguage();
  const { user, loading } = useAuth();
  const location = useLocation();

  // Navbar faqat authenticated userlar va login sahifasida emas ko'rinadi
  const hideNavbar = location.pathname === "/" || !user;

  useEffect(() => {
    try {
      localStorage.setItem("preferredTheme", dark ? "dark" : "light");
    } catch {
      /* ignore */
    }
  }, [dark]);

  // Agar hali loading bo'lsa
  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          backgroundColor: dark ? "#1a1a1a" : "#f5f5f5",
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
          <p style={{ color: dark ? "#f8fafc" : "#111827" }}>{t("catalog.loading")}</p>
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

  return (
    <ThemeProvider theme={dark ? darkTheme : lightTheme}>
      <AppWrapper>
        {/* Navbar faqat login sahifasida va authenticated userlar uchun ko'rinadi */}
        {!hideNavbar && <Navbar dark={dark} setDark={setDark} user={user} />}

        <Suspense fallback={<PageFallback text={t("catalog.loading")} />}>
        <Routes>
          {/* Login page: only for users who are not logged in */}
          <Route
            path="/"
            element={
              !user ? (
                <Login dark={dark} setDark={setDark} />
              ) : (
                <Navigate
                  to={
                    location.state?.from?.pathname && location.state.from.pathname !== "/"
                      ? `${location.state.from.pathname}${location.state.from.search || ""}`
                      : getHomePath(user.role)
                  }
                  replace
                />
              )
            }
          />

          {/* Public QR verification page (no login needed) */}
          <Route path="/verify" element={<VerifyReport />} />

          {/* Student routes */}
          <Route
            path="/student/dashboard"
            element={
              <PrivateRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentDashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/practise/create/:practiceDayId"
            element={
              <PrivateRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentPractiseCreate />
              </PrivateRoute>
            }
          />
          <Route
            path="/student/final-report"
            element={
              <PrivateRoute allowedRoles={[ROLES.STUDENT]}>
                <StudentFinalReport />
              </PrivateRoute>
            }
          />

          {/* One practice day with its report (the student sees own days) */}
          <Route
            path="/student/practise/:id"
            element={
              <PrivateRoute allowedRoles={[...STAFF, ROLES.STUDENT]}>
                <StudentReportDetail />
              </PrivateRoute>
            }
          />

          {/* Staff: one student with all practice days */}
          <Route
            path="/student/:id"
            element={
              <PrivateRoute allowedRoles={STAFF}>
                <StudentDetail />
              </PrivateRoute>
            }
          />

          {/* Final reports */}
          <Route
            path="/final-reports"
            element={
              <PrivateRoute allowedRoles={STAFF}>
                <FinalReports />
              </PrivateRoute>
            }
          />
          <Route
            path="/final-reports/:id"
            element={
              <PrivateRoute allowedRoles={[...STAFF, ROLES.STUDENT]}>
                <FinalReportDetail />
              </PrivateRoute>
            }
          />

          {/* University structure (read only, the server filters by role) */}
          <Route
            path="/faculties"
            element={
              <PrivateRoute allowedRoles={[...ADMINS, ...RECTORS]}>
                <Faculties />
              </PrivateRoute>
            }
          />
          <Route
            path="/faculty/:id"
            element={
              <PrivateRoute allowedRoles={STRUCTURE_VIEWERS}>
                <Departments />
              </PrivateRoute>
            }
          />
          <Route
            path="/departments"
            element={
              <PrivateRoute allowedRoles={STRUCTURE_VIEWERS}>
                <Departments />
              </PrivateRoute>
            }
          />
          <Route
            path="/department/:id"
            element={
              <PrivateRoute allowedRoles={DEPARTMENT_VIEWERS}>
                <Directions />
              </PrivateRoute>
            }
          />
          <Route
            path="/directions"
            element={
              <PrivateRoute allowedRoles={DEPARTMENT_VIEWERS}>
                <Directions />
              </PrivateRoute>
            }
          />
          <Route
            path="/direction/:id"
            element={
              <PrivateRoute allowedRoles={DEPARTMENT_VIEWERS}>
                <Groups />
              </PrivateRoute>
            }
          />
          <Route
            path="/groups"
            element={
              <PrivateRoute allowedRoles={DEPARTMENT_VIEWERS}>
                <Groups />
              </PrivateRoute>
            }
          />
          <Route
            path="/group/:id"
            element={
              <PrivateRoute allowedRoles={DEPARTMENT_VIEWERS}>
                <Students />
              </PrivateRoute>
            }
          />
          <Route
            path="/students"
            element={
              <PrivateRoute allowedRoles={STAFF}>
                <Students />
              </PrivateRoute>
            }
          />

          {/* Statistics dashboard: every role except the student (the server filters the data) */}
          <Route
            path={DASHBOARD_PATH}
            element={
              <PrivateRoute allowedRoles={DASHBOARD_ROLES}>
                <Dashboard />
              </PrivateRoute>
            }
          />

          {/* Admin */}
          <Route
            path="/admin/dashboard"
            element={
              <PrivateRoute allowedRoles={ADMINS}>
                <AdminDashboard />
              </PrivateRoute>
            }
          />

          {/* 404 */}
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
        </Suspense>
      </AppWrapper>
    </ThemeProvider>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
