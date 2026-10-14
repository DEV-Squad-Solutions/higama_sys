import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";

import Home from "../pages/Home";
import ProtectedRoute from "./ProtectedRoute";
import AdminRoute from "./AdminRoute";

// ── Lazy-loaded pages (code splitting) ─────────────────────
const Login = lazy(() => import("../pages/Login"));
const Register = lazy(() => import("../pages/Register"));
const BookingPage = lazy(() => import("../pages/booking/BookingWizard"));
const ProfilePage = lazy(() => import("../pages/profile/ProfilePage"));
const AdminDashboard = lazy(() => import("../pages/admin/AdminDashboard"));
const ShowBooking = lazy(() => import("../pages/admin/ShowBooking"));
const AboutUs = lazy(() => import("../pages/AboutUs"));
const HijamaGuide = lazy(() => import("../pages/HijamaGuide"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[40vh]">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
    </div>
  );
}

export default function AppRouter() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* public */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/hijama_guide" element={<HijamaGuide />} />
        <Route path="/about_us" element={<AboutUs />} />

        {/* protected user */}
        <Route element={<ProtectedRoute />}>
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        {/* admin only */}
        <Route path="/admin" element={<AdminRoute />}>
          <Route index element={<AdminDashboard />} />
          <Route path="bookings/:id" element={<ShowBooking />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
