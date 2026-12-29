import {lazy,Suspense} from 'react';
import {RouteMessage} from './components/RouteMessage';
import AppErrorBoundary from './components/AppErrorBoundary';

import { Routes, Route, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

import Navbar from "./components/Navbar";
const Home=lazy(()=>import("./pages/Home"));
const Login=lazy(()=>import("./pages/Login"));
const Register=lazy(()=>import("./pages/Register"));
const Dashboard=lazy(()=>import("./pages/Dashboard"));
const Issues=lazy(()=>import("./pages/Issues"));
const IssueDetails=lazy(()=>import("./pages/IssueDetails"));
const ReportIssue=lazy(()=>import("./pages/ReportIssue"));
const AdminModeration=lazy(()=>import("./pages/AdminModeration"));
const WorkOrders=lazy(()=>import("./pages/WorkOrders"));
const FinanceDashboard=lazy(()=>import("./pages/FinanceDashboard"));
const Workforce=lazy(()=>import("./pages/Workforce"));
const Completions=lazy(()=>import("./pages/Completions"));
const Performance=lazy(()=>import("./pages/Performance"));
const BanAppeal=lazy(()=>import("./pages/BanAppeal"));

// New authentication pages
const VerifyEmail=lazy(()=>import("./pages/VerifyEmail"));
const ResendVerification=lazy(()=>import("./pages/ResendVerification"));
const ForgotPassword=lazy(()=>import("./pages/ForgotPassword"));
const ResetPassword=lazy(()=>import("./pages/ResetPassword"));

function App() {
  const location=useLocation();
  return (
    <>
      <Navbar />

      <AppErrorBoundary key={location.pathname}><Suspense fallback={<RouteMessage title="Loading workspace…" detail="Please wait." loading/>}><Routes>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/appeal" element={<BanAppeal />} />

        {/* Email verification */}
        <Route
          path="/verify-email"
          element={<VerifyEmail />}
        />

        <Route
          path="/resend-verification"
          element={<ResendVerification />}
        />

        {/* Password recovery */}
        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        {/* Protected pages */}
        <Route path="/performance" element={<ProtectedRoute roles={['admin', 'field_officer', 'finance_officer']}><Performance /></ProtectedRoute>} />
        <Route path="/completions" element={<ProtectedRoute roles={['admin', 'field_officer', 'citizen']}><Completions /></ProtectedRoute>} />
        <Route path="/workforce" element={<ProtectedRoute roles={['admin', 'field_officer', 'finance_officer']}><Workforce /></ProtectedRoute>} />
        <Route path="/finance" element={<ProtectedRoute roles={['admin', 'field_officer', 'finance_officer']}><FinanceDashboard /></ProtectedRoute>} />
        <Route path="/work-orders" element={<ProtectedRoute roles={['admin', 'field_officer']}><WorkOrders /></ProtectedRoute>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/issues"
          element={
            <ProtectedRoute>
              <Issues />
            </ProtectedRoute>
          }
        />

        <Route
          path="/issues/:id"
          element={
            <ProtectedRoute>
              <IssueDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/report-issue"
          element={
            <ProtectedRoute roles={['admin', 'citizen']}>
              <ReportIssue />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/moderation"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminModeration />
            </ProtectedRoute>
          }
        />
      <Route path="*" element={<RouteMessage title="Page not found" detail="This address does not match a CivicPulse page."/>}/></Routes></Suspense></AppErrorBoundary>
    </>
  );
}

export default App;
