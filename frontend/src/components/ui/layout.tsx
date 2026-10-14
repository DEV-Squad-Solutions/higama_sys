import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppButton from "./WhatsAppButton";

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#EFF4FA] text-[#0E2A56] dark:bg-[#061327] dark:text-[#E8F0FB] transition-colors duration-300">
        <WhatsAppButton />
      <Navbar />
      <main className="">{children}</main>
      <Footer />
    </div>
  );
}

export default Layout;