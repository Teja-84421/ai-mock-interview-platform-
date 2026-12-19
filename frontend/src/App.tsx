import { lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute, PublicOnlyRoute } from "./routes/ProtectedRoute";
import { AppLayout } from "./layouts/AppLayout";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from "./pages/auth/AuthPages";
import { ResumePage } from "./pages/resume/ResumePage";
import { ResumeDetailPage } from "./pages/resume/ResumeDetailPage";
import { InterviewSetupPage } from "./pages/interview/InterviewSetupPage";
import { InterviewRoomPage } from "./pages/interview/InterviewRoomPage";
import { InterviewCompletePage } from "./pages/interview/InterviewCompletePage";
import { HistoryPage } from "./pages/reports/HistoryPage";
import { ComparePage } from "./pages/reports/ComparePage";
import { RecommendationsPage } from "./pages/reports/RecommendationsPage";
import { ProfilePage } from "./pages/profile/ProfilePage";

// Chart-heavy pages are loaded on demand to keep the initial bundle small.
const DashboardPage = lazy(() => import("./pages/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage })));
const ReportsPage = lazy(() => import("./pages/reports/ReportsPage").then((m) => ({ default: m.ReportsPage })));
const ReportPage = lazy(() => import("./pages/reports/ReportPage").then((m) => ({ default: m.ReportPage })));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/resumes" element={<ResumePage />} />
          <Route path="/resumes/:id" element={<ResumeDetailPage />} />
          <Route path="/interviews/new" element={<InterviewSetupPage />} />
          <Route path="/interviews/:id" element={<InterviewRoomPage />} />
          <Route path="/interviews/:id/complete" element={<InterviewCompletePage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/compare" element={<ComparePage />} />
          <Route path="/reports/:id" element={<ReportPage />} />
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
