import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "@/components/layout/Header";
import HeaderApp from "@/components/layout/HeaderApp";
import Footer from "@/components/layout/Footer";
import { ScrollToTop } from "@/components/common";
import { Toaster } from "@/components/ui/sonner";
import HealthReportDeepLinkHandler from "@/components/account/HealthReportDeepLinkHandler";
import AutoLoginGate from "@/components/auth/AutoLoginGate";

export default function Layout() {
  const location = useLocation();
  const isPetHome = location.pathname === "/";
  const isCompanionPreview = location.pathname === "/preview/pet-companion";
  const isFocusedSalonFlow =
    location.pathname === "/preview/salon-handoff" ||
    location.pathname === "/partner/onboarding-preview";
  const usesOwnChrome = isPetHome || isCompanionPreview;

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [location.pathname, location.hash]);

  return (
    <div className="min-h-screen flex flex-col">
      <HealthReportDeepLinkHandler />
      <AutoLoginGate />
      {/* The mirrored mutopia.pet homepage and full-height companion preview ship their own chrome. */}
      {usesOwnChrome ? null : location.pathname === "/grooming" ? <Header /> : <HeaderApp />}
      <main className="flex-1">
        <Outlet />
      </main>
      {usesOwnChrome || isFocusedSalonFlow ? null : <Footer />}
      {isCompanionPreview ? null : <ScrollToTop />}
      <Toaster />
    </div>
  );
}
