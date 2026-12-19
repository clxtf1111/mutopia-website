import { useEffect, useState } from "react";
import { getMyReferralProgress, type ReferralProgressItemOut } from "@/lib/api";

type Props = { theme: "green" | "purple" };

export default function PartnerReferralProgress({ theme }: Props) {
  const [items, setItems] = useState<ReferralProgressItemOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isPurple = theme === "purple";
  const heading = isPurple ? "text-[#E9DDF0]" : "text-[#315B42]";
  const body = isPurple ? "text-[#6C6071]" : "text-[#66796A]";
  const border = isPurple ? "border-[#DED5E3]" : "border-[#E3ECE3]";
  const reward = isPurple ? "text-[#633479]" : "text-[#3F7652]";

  useEffect(() => {
    let active = true;
    void getMyReferralProgress()
      .then((result) => {
        if (active) setItems(result.items.filter((item) => item.kind === "partner_pet_parent" || item.kind === "partner_service"));
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Could not load referral progress.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section className={`rounded-xl border ${border} bg-white p-4`} aria-labelledby="partner-referral-progress-title">
      <div className="flex items-center justify-between gap-2"><h3 id="partner-referral-progress-title" className={`text-sm font-bold ${isPurple ? "text-[#432254]" : heading}`}>Referral progress</h3><span className={`text-[10px] font-semibold ${body}`}>{items.filter((item) => item.status === "rewarded").length} rewarded</span></div>
      {loading ? <p className={`mt-3 text-xs ${body}`}>Loading…</p> : error ? <p role="alert" className="mt-3 text-xs text-[#9B4E35]">{error}</p> : items.length ? <ul className="mt-2 divide-y divide-[#EEF3EE]">{items.slice(0, 6).map((item) => <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-1"><span className="min-w-0"><span className={`block truncate text-xs font-semibold ${isPurple ? "text-[#5B4367]" : "text-[#45634D]"}`}>{item.title}</span><span className={`mt-1 block text-[10px] ${body}`}>{item.reward} · {new Date(item.created_at).toLocaleDateString()}</span></span><span className={`shrink-0 text-[10px] font-bold capitalize ${item.status === "rewarded" ? reward : body}`}>{item.status === "rewarded" ? "Rewarded" : item.status === "expired" ? "Ended" : "In progress"}</span></li>)}</ul> : <p className={`mt-3 text-xs leading-5 ${body}`}>Pet parent and partner referrals will appear here when they join with your link.</p>}
    </section>
  );
}
