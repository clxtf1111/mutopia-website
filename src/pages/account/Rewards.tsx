import { ArrowRight, Check, Gift, HeartPulse, ShieldCheck, Sparkles, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { getCurrentUser, getMyPoints, getMyReferralProgress, type PointsBalanceOut, type ReferralProgressItemOut } from "@/lib/api";

type InvitePreview = "friend" | "partner" | null;

const rewardGroups = [
  {
    title: "Everyday care",
    icon: Sparkles,
    items: [
      { title: "Save a daily care category", reward: "+1 point", detail: "Appetite, mood, or stool. Up to 3 different categories per account each day." },
      { title: "Keep a daily streak", reward: "+1 bonus", detail: "Starting on day 3, the first daily record earns one extra point. Daily care is capped at 4 points per account per day." },
    ],
  },
  {
    title: "Care and spending records",
    icon: HeartPulse,
    items: [
      { title: "Save a pet expense", reward: "+2 points", detail: "Per unique receipt or manual expense, up to 10 rewarded expenses per account each month." },
      { title: "Save a Medical Visit", reward: "+5 points", detail: "Per completed visit record. One visit earns points once, regardless of documents or photos attached." },
      { title: "Receive a Grooming Summary", reward: "+5 points", detail: "Per completed grooming service saved to the pet’s care history." },
    ],
  },
  {
    title: "Grow the pet community",
    icon: Users,
    items: [
      { title: "Invite a new pet parent", reward: "+25 points", detail: "After they verify their account, create a pet profile, and save their first care record within 30 days." },
      { title: "Invite a pet-service partner", reward: "+50 points", detail: "After the partner’s first qualifying milestone: a salon or independent groomer submits its first report, or another service partner completes its first customer coupon redemption. Up to 3 partner referrals per month earn points." },
      { title: "Attend a partner pet event", reward: "+3 points", detail: "The event partner confirms your in-person check-in by redeeming your event coupon code. Each event code earns once." },
    ],
  },
];

export default function Rewards() {
  const [points, setPoints] = useState<PointsBalanceOut | null>(null);
  const [loadingPoints, setLoadingPoints] = useState(true);
  const [pointsError, setPointsError] = useState("");
  const [invitePreview, setInvitePreview] = useState<InvitePreview>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [referrals, setReferrals] = useState<ReferralProgressItemOut[]>([]);
  const [referralsLoading, setReferralsLoading] = useState(true);
  const [referralsError, setReferralsError] = useState("");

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

  useEffect(() => {
    let active = true;
    void getMyReferralProgress()
      .then((result) => {
        if (active) setReferrals(result.items.filter((item) => item.kind === "pet_parent" || item.kind === "pet_service"));
      })
      .catch((error: unknown) => {
        if (active) setReferralsError(error instanceof Error ? error.message : "Could not load your invitation progress.");
      })
      .finally(() => { if (active) setReferralsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void getCurrentUser()
      .then((user) => { if (active) setInviteCode(user.invite_code?.trim() ?? ""); })
      .catch(() => { if (active) setInviteError("Your invite link is temporarily unavailable."); });
    return () => { active = false; };
  }, []);

  async function copyInviteLink() {
    if (!inviteCode || !invitePreview) {
      setInviteError("Your invite link is temporarily unavailable.");
      return;
    }
    const url = invitePreview === "friend"
      ? `${window.location.origin}/?invite_code=${encodeURIComponent(inviteCode)}`
      : `${window.location.origin}/partner/setup?owner_invite_code=${encodeURIComponent(inviteCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      setInviteError("");
    } catch {
      setInviteError("Clipboard access is blocked. Copy this link manually:");
    }
  }

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <header className="mb-6">
          <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Gift className="size-4" aria-hidden="true" /> Mutopia rewards</p>
          <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#4A3C2A] sm:text-[30px]">Paw Points</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#75685D]">Keep useful care records and invite people who make local pet care better.</p>
        </header>

        <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">
          <Sparkles className="mt-1 size-4 shrink-0 text-[#4F8060]" aria-hidden="true" />
          <p><strong>Current points rules.</strong> Paw Points are added after an eligible record or referral is saved. Use eligible Local Offers to redeem points; invitation rewards are credited only after the invited account completes its qualifying steps.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex size-12 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Gift className="size-6" aria-hidden="true" /></div>
            <p className="mt-5 text-sm font-semibold text-[#75685D]">Connected balance</p>
            <p className="mt-1 font-comfortaa text-3xl font-bold text-[#4A3C2A]">{loadingPoints ? "Loading…" : pointsError ? "Unavailable" : `${points?.balance ?? 0} points`}</p>
            {pointsError && <p role="alert" className="mt-2 text-xs text-[#9B4E35]">{pointsError}</p>}
            {!loadingPoints && !pointsError && points?.items?.length ? (
              <ul className="mt-4 space-y-2">
                {points.items.map((entry) => <li key={entry.id} className="flex items-start justify-between gap-3 rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs"><span className="text-[#66796A]">{entry.description}<span className="mt-1 block text-[10px] text-[#829184]">{new Date(entry.created_at).toLocaleDateString()}</span></span><strong className="shrink-0 text-[#315B42]">{entry.points_delta > 0 ? "+" : ""}{entry.points_delta}</strong></li>)}
              </ul>
            ) : !loadingPoints && !pointsError ? <p className="mt-3 text-xs leading-5 text-[#829184]">Your points activity will appear here.</p> : null}
            <div className="mt-5 rounded-xl bg-[#F7FBF7] p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#315B42]"><ShieldCheck className="size-4 text-[#4F8060]" aria-hidden="true" /> Your choice and privacy</div>
              <p className="mt-2 text-xs leading-5 text-[#66796A]">Points do not depend on sharing medical details, diagnoses, or private care notes with a business.</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => { setInviteCopied(false); setInviteError(""); setInvitePreview("friend"); }} className="inline-flex items-center gap-1 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">Invite a pet parent <ArrowRight className="size-3.5" /></button>
              <button type="button" onClick={() => { setInviteCopied(false); setInviteError(""); setInvitePreview("partner"); }} className="inline-flex items-center gap-1 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">Invite a pet service <ArrowRight className="size-3.5" /></button>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2"><Users className="size-5 text-[#4F8060]" aria-hidden="true" /><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">How Paw Points are earned and used</h2></div>
            {rewardGroups.map(({ title, icon: GroupIcon, items }) => (
              <div key={title} className="rounded-xl border border-[#E3ECE3] p-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#315B42]"><GroupIcon className="size-4 text-[#4F8060]" aria-hidden="true" />{title}</h3>
                <div className="mt-3 space-y-3">
                  {items.map((item) => <article key={item.title} className="flex flex-col gap-1 border-t border-[#EEF3EE] pt-3 first:border-0 first:pt-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"><div><p className="text-xs font-semibold text-[#45634D]">{item.title}</p><p className="mt-1 text-xs leading-5 text-[#718174]">{item.detail}</p></div><strong className="shrink-0 text-xs text-[#3F7652]">{item.reward}</strong></article>)}
                </div>
              </div>
            ))}
            <p className="rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#718174]">Duplicate receipts and repeat uploads do not earn extra points. Opening the app, starting a chat, creating a pet profile, or browsing an offer does not earn points.</p>
          </section>
        </div>

        <section className="mt-5 rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Referral progress</p><h2 className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">Your invitations</h2><p className="mt-1 text-xs leading-5 text-[#718174]">Progress shows whether an invite has completed its first eligible milestone. We do not reveal invited users’ private profile details.</p></div><span className="text-xs font-semibold text-[#58715D]">{referrals.filter((item) => item.status === "rewarded").length} rewarded</span></div>
          {referralsError ? <p role="alert" className="mt-4 rounded-lg bg-[#FFF6F2] p-3 text-xs text-[#9B4E35]">{referralsError}</p> : referralsLoading ? <p className="mt-4 text-sm text-[#829184]">Loading invitation progress…</p> : referrals.length ? <ul className="mt-4 divide-y divide-[#E8EFE8]">{referrals.map((item) => <li key={item.id} className="flex flex-col gap-2 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold text-[#45634D]">{item.title}</p><p className="mt-1 text-[11px] text-[#829184]">{new Date(item.created_at).toLocaleDateString()} · {item.reward}</p></div><span className={`self-start rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${item.status === "rewarded" ? "bg-[#EAF4EA] text-[#3F7652]" : item.status === "expired" ? "bg-[#F2F0ED] text-[#786E62]" : "bg-[#FFF7E8] text-[#8C6529]"}`}>{item.status === "rewarded" ? "Rewarded" : item.status === "expired" ? "Window ended" : "In progress"}</span></li>)}</ul> : <p className="mt-4 rounded-xl border border-dashed border-[#D8E8D9] bg-[#FBFDFB] p-4 text-sm text-[#829184]">Your friend and partner invitations will appear here after they join using your link.</p>}
        </section>

        <section className="mt-5 rounded-2xl border border-[#D8E8D9] bg-[#F7FBF7] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Current provisional rule</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">100 Paw Points → $5 off</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Eligible offers can be claimed with Paw Points; other Local Offers remain free to browse and save. This conversion is a provisional product rule, and each offer shows its own points cost and redemption terms.</p></div>
            <Link to="/account/offers" className="inline-flex items-center gap-2 self-start rounded-lg border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#EEF6EE] sm:self-auto">See local offers <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
        </section>
      </AccountContentContainer>

      {invitePreview && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#183322]/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInvitePreview(null); }}><section role="dialog" aria-modal="true" aria-labelledby="reward-invite-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"><div className="flex items-start justify-between gap-3"><h2 id="reward-invite-title" className="font-comfortaa text-lg font-bold text-[#315B42]">{invitePreview === "friend" ? "Invite a pet parent" : "Invite a local pet service"}</h2><button type="button" onClick={() => setInvitePreview(null)} aria-label="Close invitation" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><p className="mt-3 text-sm leading-6 text-[#66796A]">{invitePreview === "friend" ? "Share your link. Your friend earns a Paw Points invitation reward after joining and saving their first eligible pet care record." : "Share your partner onboarding link. You earn Paw Points after the partner completes its first qualifying milestone: a grooming report for a grooming business, or a first coupon redemption for another pet service."}</p><p className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs text-[#526B57]">{inviteCode ? `Your invite code: ${inviteCode}` : "Loading your personal invite code…"}</p>{inviteError && <p role="alert" className="mt-2 text-xs leading-5 text-[#9B4E35]">{inviteError}{inviteError.startsWith("Clipboard") && inviteCode ? <code className="mt-1 block break-all text-[#66796A]">{invitePreview === "friend" ? `${window.location.origin}/?invite_code=${inviteCode}` : `${window.location.origin}/partner/setup?owner_invite_code=${inviteCode}`}</code> : null}</p>}<button type="button" onClick={() => void copyInviteLink()} disabled={!inviteCode} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{inviteCopied ? <><Check className="size-4" /> Link copied</> : "Copy invite link"}</button></section></div>}
    </div>
  );
}
