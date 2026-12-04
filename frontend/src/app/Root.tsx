import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import { CenterProvider, useCenter } from "./lib/center";
import ErrorLayer from "./lib/ErrorLayer";
import ChunkBoundary from "./lib/ChunkBoundary";
import { ConfirmProvider } from "./lib/confirm";
import { ToastProvider } from "./lib/toast";
import Shell from "./layout/Shell";
import { I } from "./lib/ui";
import { Home, Services, ServiceDetail } from "./pages/Public";
import { ForgotPassword, Login, ResetPassword, Signup, VerifyEmail } from "./pages/Auth";
import { About, Gallery, Profile, Works } from "./pages/Content";
// Staff-only screens load on demand so the public site does not download them.
const Admin = lazy(() => import("./pages/Admin"));
const Platform = lazy(() => import("./pages/Platform"));
const PlatformDoctor = lazy(() => import("./pages/PlatformDoctor"));
const Later = ({ children }: { children: React.ReactNode }) => <ChunkBoundary><Suspense fallback={<div className="wrap"><div className="card sk" style={{ height: 160 }} /></div>}>{children}</Suspense></ChunkBoundary>;
import Booking from "./pages/Booking";
import { PayStub } from "./pages/Pay";
import { BookingDetail, Bookings, ConfirmBooking, Done } from "./pages/Bookings";


function NotFound() {
  const { slug } = useParams();
  return <div className="wrap"><div className="state"><span className="ic"><I n="triangle-exclamation" /></span><h1>الصفحة دي مش موجودة</h1><p className="muted">الرابط غلط أو الصفحة اتنقلت.</p><a className="btn" href={slug ? `/c/${slug}` : "/"}>الرجوع للرئيسية</a></div></div>;
}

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
        <Route path="admin" element={<Later><Admin /></Later>} />
        <Route path="admin/:tab" element={<Later><Admin /></Later>} />
        <Route path="platform" element={<Later><Platform /></Later>} />
        <Route path="platform/doctor" element={<Later><PlatformDoctor /></Later>} />
        <Route path="profile" element={<Profile />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="bookings/:id" element={<BookingDetail />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

const Slugged = () => { const { slug } = useParams(); return <CenterProvider slug={slug || null}><Pages /></CenterProvider>; };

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
