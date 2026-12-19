import { Navigate, useLocation } from "react-router-dom";
import BaseAccountLayoutShell from "@/components/layout/BaseAccountLayoutShell";
import AccountBottomNav from "@/components/layout/AccountBottomNav";
import Footer from "@/components/layout/Footer";
import { useAuthStore } from "@/components/auth/authStore";
import { STORAGE_KEYS } from "@/lib/storageKeys";
import GroomerHeader from "@/modules/groomer/components/GroomerHeader";
import GroomerSidebar from "@/modules/groomer/components/GroomerSidebar";

export default function GroomerLayout() {
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const userInfo = useAuthStore((state) => state.userInfo);
  const groomerRootPaths = new Set([
    "/groomer/dashboard",
    "/groomer/account",
    "/groomer/my-work",
    "/groomer/earnings",
    "/groomer/promotions",
    "/groomer/menu",
    "/groomer/notifications",
  ]);
  const showBottomNav = groomerRootPaths.has(location.pathname);
  const hasAccessToken =
    typeof window !== "undefined" &&
    !!window.localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

  if (!hasAccessToken && !user && !userInfo) {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }

  return (
    <BaseAccountLayoutShell
      rootClassName="bg-[#633479]"
      contentBackgroundClassName="bg-[#633479]"
      themeColor="#633479"
      contentContainerClassName="w-full max-w-[1248px] mx-auto flex flex-1 overflow-hidden gap-6 mt-6 mb-2 sm:mt-14 sm:mb-6"
      sidebar={<GroomerSidebar className="hidden lg:block" />}
      header={<GroomerHeader />}
      footer={<Footer />}
      footerClassName="hidden lg:block"
      bottomNav={showBottomNav ? <AccountBottomNav /> : null}
      bottomNavClassName={showBottomNav ? "lg:hidden" : "hidden"}
      insetClassName={
        showBottomNav
          ? "overflow-visible rounded-none bg-transparent pb-[96px] lg:overflow-auto lg:rounded-lg lg:pb-0"
          : "overflow-visible rounded-none bg-transparent pb-0 lg:overflow-auto lg:rounded-lg"
      }
      contentGrow={false}
    />
  );
}
