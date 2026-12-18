import { ArrowRight, Gift, HeartHandshake, ShieldCheck, Sparkles, Store, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { getMyPoints, type PointsBalanceOut } from "@/lib/api";

const earningIdeas = [
  {
    icon: Sparkles,
    id: "daily",
    title: "Daily check-in — 1 point",
    detail: "Earn at most 1 point per pet-parent account per calendar day, even if you save several records that day.",
  },
  {
    icon: HeartHandshake,
    id: "friend",
    title: "Invite a friend — 5 points",
    detail: "Earn 5 points when a new pet parent joins Mutopia through your invitation.",
  },
  {
    icon: Store,
    id: "partner",
    title: "Invite a pet-service partner — 10 points",
    detail: "Earn 10 points when a salon you invited creates its partner account from your grooming QR.",
  },
  {
    icon: Gift,
    id: "grooming",
    title: "Submit a grooming record",
    detail: "A completed salon grooming report is eligible to earn points. The per-report amount still needs to be set.",
  },
];

export default function Rewards() {
  const [points, setPoints] = useState<PointsBalanceOut | null>(null);
  const [loadingPoints, setLoadingPoints] = useState(true);
  const [pointsError, setPointsError] = useState("");
  const [invitePreview, setInvitePreview] = useState<"friend" | "partner" | null>(null);

  useEffect(() => {
    let active = true;
    void getMyPoints()
      .then((result) => { if (active) setPoints(result); })
      .catch((error: unknown) => {
        if (active) setPointsError(error instanceof Error ? error.message : "Could not load your points.");
      })
      .finally(() => { if (active) setLoadingPoints(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="pet-care-theme w-full min-h-full flex flex-col">
      <AccountContentContainer className="px-5 pb-8 sm:px-6 sm:pb-10 flex-1">
        <div className="mb-6">
          <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Gift className="size-4" aria-hidden="true" /> Mutopia rewards</p>
          <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#4A3C2A] sm:text-[30px]">Rewards for growing good care</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75685D]">Earn points by keeping care records and bringing pet parents and local services into the Mutopia community.</p>
        </div>

        <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">
          <Sparkles className="mt-1 size-4 shrink-0 text-[#4F8060]" aria-hidden="true" />
          Salon referrals from your grooming QR now earn 10 points when a new salon account is created. Daily check-ins, friend invitations, and point redemption are not connected yet.
        </div>

        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex size-12 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Gift className="size-6" aria-hidden="true" /></div>
            <p className="mt-5 text-sm font-semibold text-[#75685D]">Your points</p>
            <p className="mt-1 font-comfortaa text-3xl font-bold text-[#4A3C2A]">{loadingPoints ? "Loading…" : pointsError ? "Unavailable" : `${points?.balance ?? 0} points`}</p>
            <p className="mt-3 text-sm leading-6 text-[#75685D]">Points earned for inviting a salon appear here with their reason and date.</p>
            {pointsError && <p role="alert" className="mt-2 text-xs text-[#9B4E35]">{pointsError}</p>}
            {!loadingPoints && !pointsError && points?.items?.length ? <ul className="mt-4 space-y-2">{points.items.map((entry) => <li key={entry.id} className="flex items-start justify-between gap-3 rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs"><span className="text-[#66796A]">{entry.description}<span className="mt-1 block text-[10px] text-[#829184]">{new Date(entry.created_at).toLocaleDateString()}</span></span><strong className="shrink-0 text-[#315B42]">+{entry.points_delta}</strong></li>)}</ul> : null}
            <div className="mt-5 rounded-xl bg-[#F7FBF7] p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#315B42]"><ShieldCheck className="size-4 text-[#4F8060]" aria-hidden="true" /> Your choice and privacy</div>
              <p className="mt-2 text-xs leading-5 text-[#66796A]">Care notes stay private unless you choose to share them. Points won’t depend on sharing medical details.</p>
            </div>
          </section>

          <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2"><Users className="size-5 text-[#4F8060]" aria-hidden="true" /><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Ways to take part</h2></div>
            <div className="mt-4 space-y-3">
              {earningIdeas.map(({ id, icon: ItemIcon, title, detail }) => (
                <article key={title} className="flex gap-3 rounded-xl border border-[#E3ECE3] p-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><ItemIcon className="size-4" aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-[#315B42]">{title}</h3><p className="mt-1 text-xs leading-5 text-[#66796A]">{detail}</p>{id === "daily" && <Link to="/account/companion" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Open Pet Companion <ArrowRight className="size-3.5" /></Link>}{id === "friend" && <button type="button" onClick={() => setInvitePreview("friend")} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Preview friend invitation <ArrowRight className="size-3.5" /></button>}{id === "partner" && <button type="button" onClick={() => setInvitePreview("partner")} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Preview partner invitation <ArrowRight className="size-3.5" /></button>}{id === "grooming" && <Link to="/account/reports" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Open Care History <ArrowRight className="size-3.5" /></Link>}</div>
                </article>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-[#75685D]">Salon invitations are credited through the pet owner’s grooming QR. Other invitation types will be connected in a later rewards update.</p>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-[#D8E8D9] bg-[#F7FBF7] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Redeem local offers</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Future rewards may include partner coupons and limited offers that fit your pet and area. Point costs and availability will be shown before you redeem.</p></div>
            <Link to="/account/offers" className="inline-flex items-center gap-2 self-start rounded-lg border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#EEF6EE] sm:self-auto">See local offers <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </section>
      </AccountContentContainer>
      {invitePreview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#183322]/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInvitePreview(null); }}><section role="dialog" aria-modal="true" aria-labelledby="reward-invite-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"><div className="flex items-start justify-between gap-3"><h2 id="reward-invite-title" className="font-comfortaa text-lg font-bold text-[#315B42]">{invitePreview === "friend" ? "Invite a pet parent" : "Invite a local pet service"}</h2><button type="button" onClick={() => setInvitePreview(null)} aria-label="Close invitation preview" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><p className="mt-3 text-sm leading-6 text-[#66796A]">{invitePreview === "friend" ? "“Join me on Mutopia to keep your pet’s care notes and service summaries together.”" : "“Join Mutopia to keep your grooming clients’ care records organized and share local offers with pet families.”"}</p><p className="mt-3 rounded-lg border border-dashed border-[#D8E8D9] bg-[#FBFDFB] p-3 text-xs leading-5 text-[#718174]">The share link and invitation tracking are not connected in this preview. Points are added only when the future invitation meets the qualifying rules.</p><button type="button" onClick={() => setInvitePreview(null)} className="mt-5 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Close preview</button></section></div>}
    </div>
  );
}
