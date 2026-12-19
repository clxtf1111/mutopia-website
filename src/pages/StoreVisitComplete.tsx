import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowRight, Check, LoaderCircle, Megaphone, PawPrint, RefreshCw, Store, Users } from "lucide-react";
import { OrangeButton } from "@/components/common";
import { LoginModal } from "@/components/auth/LoginModal";
import { useAuthStore } from "@/components/auth/authStore";
import { isPreviewEnvironment } from "@/lib/previewEnvironment";
import { HttpError } from "@/lib/http";
import { claimStoreVisitAsPartner, createOrUpdatePartnerProfile, getMyPartnerProfile, getStoreVisit, retryStoreVisitAnalysis, sendStoreVisitPartnerInvite, type StoreVisitOut } from "@/lib/api";

const AREA_LABELS: Record<string, string> = {
  skin: "Skin and coat",
  ear: "Ears",
  eye: "Eyes",
  mouth: "Mouth",
  mobility: "Posture and mobility",
};

export default function StoreVisitComplete() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [visit, setVisit] = useState<StoreVisitOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState("");
  const [loginOpen, setLoginOpen] = useState(false);
  const [partnerSetupOpen, setPartnerSetupOpen] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerAddress, setPartnerAddress] = useState("");
  const [partnerEmailError, setPartnerEmailError] = useState("");
  const [partnerSaving, setPartnerSaving] = useState(false);
  const [partnerLinked, setPartnerLinked] = useState(false);
  const [partnerReferralPointsAwarded, setPartnerReferralPointsAwarded] = useState(false);
  const [partnerMessage, setPartnerMessage] = useState("");
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteSentTo, setInviteSentTo] = useState("");
  const [inviteError, setInviteError] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      setVisit(await getStoreVisit(token));
      setError("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load the grooming report.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (!visit) return;
    setPartnerName((current) => current || visit.store_name || "");
    setPartnerEmail((current) => current || visit.store_email || "");
    setPartnerAddress((current) => current || visit.store_address || "");
    if (visit.partner_claimed) setPartnerLinked(true);
  }, [visit]);
  useEffect(() => {
    if (!token || !visit || !["pending", "running"].includes(visit.analysis_status)) return;
    const timer = window.setInterval(() => void refresh(), 2500);
    return () => window.clearInterval(timer);
  }, [refresh, token, visit]);

  const retry = async () => {
    if (!token) return;
    setRetrying(true);
    try {
      await retryStoreVisitAnalysis(token);
      await refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not restart AI report generation.");
    } finally {
      setRetrying(false);
    }
  };

  const beginPartnerSetup = async () => {
    if (!token) return;
    setPartnerMessage("");
    if (!userInfo?.id) {
      setLoginOpen(true);
      return;
    }
    try {
      const profile = await getMyPartnerProfile();
      if (profile.partner_type === "salon") {
        await claimStoreVisitAsPartner(token);
        setPartnerLinked(true);
        setPartnerName(profile.business_name);
        setPartnerEmail(profile.contact_email);
        setPartnerAddress(profile.address);
        return;
      }
    } catch (requestError) {
      if (!(requestError instanceof HttpError && requestError.status === 404)) {
        setPartnerMessage(requestError instanceof Error ? requestError.message : "Could not check the partner account.");
        return;
      }
    }
    setPartnerSetupOpen(true);
  };

  const savePartnerProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partnerEmail.trim())) {
      setPartnerEmailError("Enter a valid email address, for example salon@example.com.");
      return;
    }
    setPartnerEmailError("");
    setPartnerSaving(true);
    setPartnerMessage("");
    try {
      const profile = await createOrUpdatePartnerProfile({
        partner_type: "salon",
        business_name: partnerName.trim(),
        contact_email: partnerEmail.trim(),
        address: partnerAddress.trim(),
        store_visit_token: token,
      });
      setPartnerName(profile.business_name);
      setPartnerEmail(profile.contact_email);
      setPartnerAddress(profile.address);
      setPartnerReferralPointsAwarded(Boolean(profile.referral_points_awarded));
      setPartnerLinked(true);
      setPartnerSetupOpen(false);
      await refresh();
    } catch (requestError) {
      if (requestError instanceof HttpError && requestError.status === 400 && /email/i.test(requestError.message)) {
        setPartnerEmailError("Enter a valid email address, for example salon@example.com.");
      } else {
        setPartnerMessage(requestError instanceof Error ? requestError.message : "Could not create the salon account. Please try again.");
      }
    } finally {
      setPartnerSaving(false);
    }
  };

  const sendOwnerInvite = async () => {
    if (!token) return;
    setInviteSending(true);
    setInviteError("");
    setInviteSentTo("");
    try {
      const result = await sendStoreVisitPartnerInvite(token);
      setInviteSentTo(result.email);
    } catch (requestError) {
      setInviteError(requestError instanceof Error ? requestError.message : "Could not email the salon claim link.");
    } finally {
      setInviteSending(false);
    }
  };

  const analysisStatus = visit?.analysis_status;
  const isGenerating = analysisStatus === "pending" || analysisStatus === "running";

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-[720px] flex-col items-center gap-5 px-4 py-10">
      <div className="flex size-14 items-center justify-center rounded-full bg-[#E4F1E2] text-[#548454]" aria-hidden="true"><Check className="size-7" /></div>
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#6A9B6D]"><PawPrint className="size-4" /> In-store grooming</p>
        <h1 className="font-comfortaa text-[24px] font-bold text-[#4a3c2a]">Grooming report submitted</h1>
        <p className="max-w-[540px] text-[14px] leading-6 text-[#64748B]">The photos, observations, salon name, and contact details are saved to {visit?.pet_name ? `${visit.pet_name}’s` : "the pet’s"} Mutopia care record. No salon account is needed to complete this handoff.</p>
      </div>

      {loading && <div role="status" className="flex items-center gap-2 rounded-xl bg-[#F7FAF6] px-4 py-3 text-sm text-[#64748B]"><LoaderCircle className="size-4 animate-spin" /> Loading the report…</div>}
      {error && <p role="alert" className="w-full rounded-xl bg-[#FFF5F1] px-4 py-3 text-sm text-[#9B4E35]">{error}</p>}

      {!loading && isGenerating && <div role="status" className="flex w-full items-center gap-3 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-4 text-sm leading-6 text-[#315B42]"><LoaderCircle className="size-5 shrink-0 animate-spin" /><span>The AI grooming summary is being prepared. The salon can close this page; the owner can view the saved report in Care History.</span></div>}

      {!loading && analysisStatus === "succeeded" && visit && <section className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><Check className="size-5 text-[#548454]" /><h2 className="font-comfortaa text-lg font-bold text-[#4a3c2a]">AI-assisted grooming summary</h2></div><p className="mt-3 text-sm leading-6 text-[#64748B]">{visit.analysis_summary}</p>{Object.keys(visit.analysis_results ?? {}).length > 0 && <div className="mt-4 space-y-3">{Object.entries(visit.analysis_results).map(([area, result]) => <article key={area} className="rounded-xl bg-[#F7FAF6] p-3"><p className="text-xs font-bold uppercase tracking-wide text-[#548454]">{AREA_LABELS[area] ?? area} · {result.status === "attention_needed" ? "Follow up" : "No concern flagged"}</p><p className="mt-1 text-sm leading-5 text-[#526B57]">{result.description}</p></article>)}</div>}<p className="mt-4 text-xs leading-5 text-[#7B897D]">This is a visual grooming screening, not a veterinary diagnosis. If you remain concerned, contact a veterinarian.</p></section>}

      {!loading && analysisStatus === "failed" && <section className="w-full rounded-xl border border-[#F3D4CA] bg-[#FFF8F5] p-4"><div className="flex items-center gap-2 text-sm font-bold text-[#8A4E3D]"><AlertCircle className="size-4" /> The report was saved, but AI summary generation did not finish.</div><p className="mt-2 text-xs leading-5 text-[#8A6257]">{visit?.analysis_error_code === "provider_not_configured" ? "The AI service is not fully configured yet. Your report and photos are saved; Mutopia support can finish setup and retry the summary." : visit?.analysis_error_code === "provider_auth_failed" ? "The AI service could not authorize this request. Your report and photos are saved; Mutopia support needs to check the service configuration." : visit?.analysis_error_code === "provider_unavailable" ? "The configured AI service is temporarily unavailable. Your report and photos are saved; please retry in a few minutes." : visit?.analysis_error_code === "provider_rate_limited" ? "The configured AI service is receiving too many requests. Your report and photos are saved; please retry shortly." : "Your report and photos are saved. Mutopia support can review the failure and retry the AI summary."}</p>{visit?.analysis_error_code !== "provider_not_configured" && visit?.analysis_error_code !== "provider_auth_failed" && <button type="button" disabled={retrying} onClick={() => void retry()} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><RefreshCw className={`size-4 ${retrying ? "animate-spin" : ""}`} />{retrying ? "Retrying…" : "Retry AI summary"}</button>}</section>}

      {!loading && visit && (
        <section className="w-full rounded-2xl border border-[#D8E8D9] bg-[#F7FBF7] p-5 shadow-sm">
          {partnerLinked ? (
            <>
              <div className="flex items-center gap-2 text-[#315B42]"><Check className="size-5" /><h2 className="font-comfortaa text-lg font-bold">Salon account linked</h2></div>
              <p className="mt-2 text-sm leading-6 text-[#66796A]">{partnerName || visit.store_name} is now linked to this visit. {partnerReferralPointsAwarded ? "The pet owner who shared this QR has received 50 Paw Points for bringing your salon onto Mutopia." : "The pet owner who shared this QR is recorded as the salon’s referral source."}</p>
            </>
          ) : (
            <>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#4E8060]"><Store className="size-4" /> Grow your salon with Mutopia</p>
              <h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Turn this first visit into a lasting partnership</h2>
              <div className="mt-3 space-y-2 text-sm leading-6 text-[#66796A]">
                <p className="flex gap-2"><Users className="mt-1 size-4 shrink-0 text-[#4E8060]" />Keep the pets you serve and their salon visit records together, so repeat care is easier to manage.</p>
                <p className="flex gap-2"><PawPrint className="mt-1 size-4 shrink-0 text-[#4E8060]" />Give existing clients a useful care history and reach new local pet families through Mutopia.</p>
                <p className="flex gap-2"><Megaphone className="mt-1 size-4 shrink-0 text-[#4E8060]" />Share your salon services and products with local pet owners using promotion tools, free during the launch phase.</p>
                <p className="flex gap-2"><PawPrint className="mt-1 size-4 shrink-0 text-[#4E8060]" />The pet owner who invited your salon earns 50 Paw Points after your first completed salon report is linked to your partner account.</p>
              </div>
              <div className="mt-4">
                {!isPreviewEnvironment && visit.store_email && <div className="mb-4 rounded-xl border border-[#E3ECE3] bg-white p-4"><h3 className="text-sm font-bold text-[#315B42]">Are you the salon owner?</h3><p className="mt-1 text-xs leading-5 text-[#718174]">If you are filling this out for the owner, send a one-time setup link to the salon contact email. The owner can sign in or create a Mutopia account and link this report.</p><button type="button" onClick={() => void sendOwnerInvite()} disabled={inviteSending || Boolean(inviteSentTo)} className="mt-3 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652] disabled:opacity-60">{inviteSending ? "Sending…" : inviteSentTo ? `Link sent to ${inviteSentTo}` : `Email setup link to ${visit.store_email}`}</button>{inviteSentTo && <p role="status" className="mt-2 text-[11px] leading-5 text-[#416B4A]">The claim link expires in 14 days. It contains no pet photos or medical details.</p>}{inviteError && <p role="alert" className="mt-2 text-[11px] leading-5 text-[#9B4E35]">{inviteError}</p>}</div>}
                {!partnerSetupOpen ? (
                  <button type="button" onClick={() => void beginPartnerSetup()} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">{userInfo?.id ? "Set up salon partner account" : "Create salon partner account"}</button>
                ) : (
                  <form onSubmit={(event) => void savePartnerProfile(event)} className="grid gap-3 rounded-xl border border-[#D8E8D9] bg-white p-4 sm:grid-cols-2">
                    <label className="text-xs font-semibold text-[#45634D]">Salon name *<input required maxLength={160} value={partnerName} onChange={(event) => setPartnerName(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-[#45634D]">Contact email *<input required type="email" maxLength={254} aria-invalid={Boolean(partnerEmailError)} value={partnerEmail} onChange={(event) => { setPartnerEmail(event.target.value); setPartnerEmailError(""); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" />{partnerEmailError && <span role="alert" className="mt-1 block text-[11px] text-[#B42318]">{partnerEmailError}</span>}</label>
                    <label className="text-xs font-semibold text-[#45634D] sm:col-span-2">Address <span className="font-normal text-[#829184]">(optional)</span><input maxLength={255} value={partnerAddress} onChange={(event) => setPartnerAddress(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label>
                    <p className="text-xs leading-5 text-[#718174] sm:col-span-2">Use your existing Mutopia account or create one above. This creates your salon partner profile and links this report to it.</p>
                    <div className="flex flex-wrap gap-3 sm:col-span-2"><button type="submit" disabled={partnerSaving} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{partnerSaving ? "Creating account…" : "Create salon account and link report"}</button><button type="button" onClick={() => setPartnerSetupOpen(false)} className="rounded-lg border border-[#D8E8D9] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Not now</button></div>
                  </form>
                )}
                {partnerMessage && <p role="alert" className="mt-3 text-xs leading-5 text-[#8A4E3D]">{partnerMessage}</p>}
                {isPreviewEnvironment && <Link to="/partner/onboarding-preview?source=scan" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Preview the complete salon setup flow <ArrowRight className="size-3.5" aria-hidden="true" /></Link>}
              </div>
            </>
          )}
        </section>
      )}

      {!loading && !visit && !error && <p className="text-sm text-[#64748B]">The report has been submitted. The pet owner can find it in Care History.</p>}
      <p className="text-center text-[13px] text-[#64748B]">The pet owner can find this visit under Care History.</p>
      <OrangeButton onClick={() => navigate("/")}>Done</OrangeButton>
      <LoginModal open={loginOpen} onOpenChange={setLoginOpen} onSuccess={() => { setLoginOpen(false); void beginPartnerSetup(); }}><span /></LoginModal>
    </main>
  );
}
