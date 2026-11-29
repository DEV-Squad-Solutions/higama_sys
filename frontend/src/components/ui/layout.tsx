import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppButton from "./WhatsAppButton";

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-page text-ink dark:bg-paged dark:text-inkinv transition-colors duration-300">
        <WhatsAppButton />
      <Navbar />
      <main className="">{children}</main>
      <Footer />
    </div>
  );
}

export default Layout;