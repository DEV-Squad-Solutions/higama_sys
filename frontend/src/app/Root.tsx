import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import { CenterProvider, useCenter } from "./lib/center";
import ErrorLayer from "./lib/ErrorLayer";
import { ConfirmProvider } from "./lib/confirm";
import { ToastProvider } from "./lib/toast";
import Shell from "./layout/Shell";
import { I } from "./lib/ui";
import { Home, Services, ServiceDetail } from "./pages/Public";
import { ForgotPassword, Login, ResetPassword, Signup, VerifyEmail } from "./pages/Auth";
import { About, Gallery, Profile, Works } from "./pages/Content";
import Admin from "./pages/Admin";
import Platform from "./pages/Platform";
import PlatformDoctor from "./pages/PlatformDoctor";
import Booking from "./pages/Booking";
import { PayStub } from "./pages/Pay";
import { BookingDetail, Bookings, ConfirmBooking, Done } from "./pages/Bookings";


function Pages() {
  const { missing } = useCenter();
  if (missing) return <div className="wrap"><div className="state err"><span className="ic"><I n="triangle-exclamation" /></span><h3>المركز غير موجود</h3><p className="muted">الرابط غلط أو المركز متوقف.</p></div></div>;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="services" element={<Services />} />
        <Route path="service/:id" element={<ServiceDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />
        <Route path="verify-email" element={<VerifyEmail />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="works" element={<Works />} />
        <Route path="about" element={<About />} />
        <Route path="book" element={<Booking />} />
        <Route path="pay/stub" element={<PayStub />} />
        <Route path="book/done" element={<Done />} />
        <Route path="confirm-booking" element={<ConfirmBooking />} />
        <Route path="admin" element={<Admin />} />
        <Route path="admin/:tab" element={<Admin />} />
        <Route path="platform" element={<Platform />} />
        <Route path="platform/doctor" element={<PlatformDoctor />} />
        <Route path="profile" element={<Profile />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="bookings/:id" element={<BookingDetail />} />
        <Route path="*" element={<Navigate to="" replace />} />
      </Route>
    </Routes>
  );
}

const Slugged = () => { const { slug } = useParams(); return <CenterProvider slug={slug || null}><Pages /></CenterProvider>; };
void lazy; void Suspense;

export default function Root() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
        <ConfirmProvider>
        <ErrorLayer />
        <Routes>
          <Route path="/c/:slug/*" element={<Slugged />} />
          <Route path="/*" element={<CenterProvider slug={null}><Pages /></CenterProvider>} />
        </Routes>
        </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
