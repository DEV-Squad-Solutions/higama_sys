import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import { CenterProvider, useCenter } from "./lib/center";
import Shell from "./layout/Shell";
import { Home, Services, ServiceDetail } from "./pages/Public";
import { Login, Signup } from "./pages/Auth";

const Soon = ({ t }: { t: string }) => <div className="wrap"><div className="state"><h3>{t}</h3><p className="muted">الصفحة دي بتتنقل للنسخة الجديدة.</p></div></div>;

function Pages() {
  const { missing } = useCenter();
  if (missing) return <div className="wrap"><div className="state"><h3>المركز غير موجود</h3><p className="muted">الرابط غلط أو المركز متوقف.</p></div></div>;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Home />} />
        <Route path="services" element={<Services />} />
        <Route path="service/:id" element={<ServiceDetail />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="gallery" element={<Soon t="معرض الأعمال" />} />
        <Route path="works" element={<Soon t="سابقة الأعمال" />} />
        <Route path="about" element={<Soon t="من نحن" />} />
        <Route path="book/*" element={<Soon t="الحجز" />} />
        <Route path="bookings" element={<Soon t="حجوزاتي" />} />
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
        <Routes>
          <Route path="/c/:slug/*" element={<Slugged />} />
          <Route path="/*" element={<CenterProvider slug={null}><Pages /></CenterProvider>} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
