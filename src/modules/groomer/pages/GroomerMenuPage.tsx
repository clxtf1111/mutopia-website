import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { ArrowRight, Gift, Megaphone } from "lucide-react";
import { Link } from "react-router-dom";

export default function GroomerMenuPage() {
  return (
    <div className="min-h-[calc(100vh-64px)] w-full bg-[#633479] px-[calc(20*var(--px393))] pb-[calc(112*var(--px393))] pt-[calc(8*var(--px393))] sm:px-5 sm:pb-28 sm:pt-2">
      <AccountContentContainer>
        <h1 className="font-comfortaa font-bold text-[32px] leading-[38px] text-white">Menu</h1>
        <p className="mt-3 font-comfortaa text-[14px] leading-[20px] text-[#E9DDF0]">
          Find tools for sharing your services with local pet families.
        </p>
        <Link to="/groomer/promotions" className="mt-6 flex items-center gap-4 rounded-2xl border border-white/20 bg-white p-5 text-[#432254] shadow-sm transition hover:bg-[#FAF7FB]">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#F0E8F4] text-[#633479]"><Megaphone className="size-5" /></span>
          <span className="min-w-0 flex-1"><strong className="flex items-center gap-2 font-comfortaa text-base"><Gift className="size-4" />Promotions & Boost Credits</strong><span className="mt-1 block text-xs leading-5 text-[#6C6071]">Invite pet parents, track earned credits, and publish local offers.</span></span>
          <ArrowRight className="size-4 shrink-0 text-[#633479]" />
        </Link>
      </AccountContentContainer>
    </div>
  );
}
