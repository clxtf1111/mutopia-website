import { ArrowRight, Gift, HeartHandshake, ShieldCheck, Sparkles, Store, Users } from "lucide-react";
import { Link } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

const earningIdeas = [
  {
    icon: Sparkles,
    title: "Daily check-in — 1 point",
    detail: "Earn at most 1 point per pet-parent account per calendar day, even if you save several records that day.",
  },
  {
    icon: HeartHandshake,
    title: "Invite a friend — 5 points",
    detail: "Earn 5 points when a new pet parent joins Mutopia through your invitation.",
  },
  {
    icon: Store,
    title: "Invite a pet-service partner — 10 points",
    detail: "Earn 10 points when a pet business you invited completes partner registration.",
  },
  {
    icon: Gift,
    title: "Submit a grooming record",
    detail: "A completed salon grooming report is eligible to earn points. The per-report amount still needs to be set.",
  },
];

export default function Rewards() {
  return (
    <div className="pet-care-theme w-full min-h-full flex flex-col">
      <AccountContentContainer className="px-5 pb-8 sm:px-6 sm:pb-10 flex-1">
        <div className="mb-6">
          <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#B56A35]"><Gift className="size-4" aria-hidden="true" /> Mutopia rewards</p>
          <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#4A3C2A] sm:text-[30px]">Rewards for growing good care</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75685D]">Earn points by keeping care records and bringing pet parents and local services into the Mutopia community.</p>
        </div>

        <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#EBD8C4] bg-white px-4 py-3 text-sm leading-6 text-[#745F4C]">
          <Sparkles className="mt-1 size-4 shrink-0 text-[#A95F2B]" aria-hidden="true" />
          These are the current draft earning rules. Point balances, partner tracking, and redemption are not connected yet.
        </div>

        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-2xl border border-[#EFE4D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex size-12 items-center justify-center rounded-full bg-[#FFF2E5] text-[#C56A25]"><Gift className="size-6" aria-hidden="true" /></div>
            <p className="mt-5 text-sm font-semibold text-[#75685D]">Your points</p>
            <p className="mt-1 font-comfortaa text-3xl font-bold text-[#4A3C2A]">Not connected</p>
            <p className="mt-3 text-sm leading-6 text-[#75685D]">When available, you’ll be able to see the reason and date for every point earned, spent, expired, or reversed.</p>
            <div className="mt-5 rounded-xl bg-[#FFFCF8] p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#4A3C2A]"><ShieldCheck className="size-4 text-[#9A6A45]" aria-hidden="true" /> Your choice and privacy</div>
              <p className="mt-2 text-xs leading-5 text-[#75685D]">Care notes stay private unless you choose to share them. Points won’t depend on sharing medical details.</p>
            </div>
          </section>

          <section className="rounded-2xl border border-[#EFE4D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2"><Users className="size-5 text-[#C56A25]" aria-hidden="true" /><h2 className="font-comfortaa text-lg font-bold text-[#4A3C2A]">Ways to take part</h2></div>
            <div className="mt-4 space-y-3">
              {earningIdeas.map(({ icon: ItemIcon, title, detail }) => (
                <article key={title} className="flex gap-3 rounded-xl border border-[#F0E8E1] p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#FFF5EA] text-[#A95F2B]"><ItemIcon className="size-4" aria-hidden="true" /></span>
                  <div><h3 className="text-sm font-bold text-[#4A3C2A]">{title}</h3><p className="mt-1 text-xs leading-5 text-[#75685D]">{detail}</p></div>
                </article>
              ))}
            </div>
            <button type="button" disabled className="mt-4 rounded-lg bg-[#E5D7C9] px-4 py-2.5 text-sm font-bold text-[#8B7E72]">Invitations will open when point tracking is connected</button>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-[#EBD8C4] bg-[#FFF5EA] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-comfortaa text-lg font-bold text-[#70482F]">Redeem local offers</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#765D4A]">Future rewards may include partner coupons and limited offers that fit your pet and area. Point costs and availability will be shown before you redeem.</p></div>
            <Link to="/account/offers" className="inline-flex items-center gap-2 self-start rounded-lg border border-[#D7B99D] bg-white px-4 py-2.5 text-sm font-bold text-[#8A542F] hover:bg-[#FFFCF8] sm:self-auto">See local offers <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </section>
      </AccountContentContainer>
    </div>
  );
}
