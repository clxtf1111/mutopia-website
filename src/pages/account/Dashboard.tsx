import { useEffect, useRef } from "react";
import { ArrowRight, Gift } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import { useAuthStore } from "@/components/auth/authStore";
import { getCurrentUser } from "@/lib/api";
import IdentitySwitchAction from "@/components/account/IdentitySwitchAction";
import MembershipCard from "@/components/account/MembershipCard";
import ShareAndEarnCard from "@/components/account/ShareAndEarnCard";
import DashboardBookingCard from "@/components/account/dashboard/DashboardBookingCard";
import DashboardHeroCard from "@/components/account/dashboard/DashboardHeroCard";
import DashboardMyCreditCard from "@/components/account/dashboard/DashboardMyCreditCard";
import DashboardMyPetsCard from "@/components/account/dashboard/DashboardMyPetsCard";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import DashboardCareHighlights from "./DashboardCareHighlights";
import DashboardCompanionCard from "./DashboardCompanionCard";

export default function Dashboard() {
  const { fetchMembershipPlans } = useAccountStore();
  const { userInfo, setUserInfo } = useAuthStore();
  const hasFetchedRef = useRef(false);
  const location = useLocation();

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    if (!userInfo) {
      getCurrentUser()
        .then((info) => {
          setUserInfo(info);
        })
        .catch((error) => {
          console.error("Failed to load user info:", error);
        });
    }

    fetchMembershipPlans();
    // Booking 数据由 DashboardBookingCard 和 DashboardHeroCard 组件自己管理
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (location.hash !== "#my-credit") return;

    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById("my-credit");
      if (!target) return;

      const headerOffset = window.innerWidth < 640 ? 96 : 88;
      const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
      window.scrollTo({ top, behavior: "smooth" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [location.hash]);

  return (
    <div className="w-full min-h-full flex flex-col">
      <AccountContentContainer
        className="px-[calc(20*var(--px493))] sm:px-6 pb-[calc(20*var(--px493))] sm:pb-8 flex-1"
        style={{ ["--px493" as never]: "calc(100vw / 493)" }}
      >
        <div className="flex flex-col gap-[calc(16*var(--px493))] sm:gap-[20px]">
          <div className="flex h-auto items-center gap-4 sm:h-[27px]">
            <h1 className="font-['Comfortaa:Bold',sans-serif] font-bold text-[20px] text-[#4A3C2A]">
              Dashboard
            </h1>
            <IdentitySwitchAction
              mode="customer"
              targetPath="/groomer/dashboard"
              className="ml-auto flex items-center"
              labelClassName="cursor-pointer font-comfortaa text-[14px] font-bold text-[#8B6357] sm:text-sm"
              switchClassName="cursor-pointer"
            />
          </div>

          <DashboardCompanionCard />
          <DashboardCareHighlights />
          <DashboardHeroCard />
          <Link
            to="/account/rewards"
            className="group flex items-center gap-4 rounded-xl border border-[#D8E8D9] bg-white p-4 shadow-sm transition-colors hover:border-[#91B69A] hover:bg-[#FBFDFB] sm:p-5"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]">
              <Gift className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-comfortaa text-sm font-bold text-[#315B42]">Mutopia Rewards</span>
              <span className="mt-1 block text-xs leading-5 text-[#66796A]">See points earned from useful care and community actions.</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-[#8AA18E] transition-transform group-hover:translate-x-0.5 group-hover:text-[#3F7652]" aria-hidden="true" />
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5ECE5] bg-white px-4 py-3 text-xs text-[#6A7E6E]">
            <span>Run a pet-care business?</span>
            <Link to="/partner/join" className="font-bold text-[#3F7652] hover:text-[#315F42]">Choose your partner type <ArrowRight className="inline size-3.5" aria-hidden="true" /></Link>
          </div>
          <DashboardBookingCard />
          <DashboardMyPetsCard />
          <div id="my-credit">
            <DashboardMyCreditCard />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-[calc(20*var(--px493))] sm:gap-6">
            <ShareAndEarnCard />
            <MembershipCard />
          </div>
        </div>
      </AccountContentContainer>
    </div>
  );
}
