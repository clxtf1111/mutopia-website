import { useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, CircleUserRound, PawPrint, Store } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

type AccountPath = "existing" | "new";
type SalonProfile = { businessName: string; contactEmail: string; address: string; serviceArea: string };

const steps = ["Account", "Salon details", "Review"];

export default function PartnerOnboardingPreview() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const fromScan = searchParams.get("source") === "scan";
  const handoffContext = (location.state as { onboardingPreview?: { businessName?: string; contactEmail?: string; address?: string } } | null)?.onboardingPreview;
  const [step, setStep] = useState(1);
  const [accountPath, setAccountPath] = useState<AccountPath | null>(null);
  const [profile, setProfile] = useState<SalonProfile>(() => ({
    businessName: handoffContext?.businessName ?? "",
    contactEmail: handoffContext?.contactEmail ?? "",
    address: handoffContext?.address ?? "",
    serviceArea: "Metro Vancouver",
  }));
  const [error, setError] = useState("");

  const updateProfile = (field: keyof SalonProfile, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
    setError("");
  };

  const continueToReview = () => {
    if (!profile.businessName.trim()) {
      setError("Enter your salon name to continue.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.contactEmail.trim())) {
      setError("Enter a valid contact email, for example salon@example.com.");
      return;
    }
    setError("");
    setStep(3);
  };

  const openWorkspace = () => {
    navigate("/partner/preview?type=salon", { state: { onboardingPreview: profile, accountPath } });
  };

  return (
    <AccountContentContainer className="mx-auto w-full max-w-5xl px-5 py-8 pb-28 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Store className="size-4" aria-hidden="true" /> Salon partner setup</p>
          <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-3xl">Set up your salon workspace</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#66796A]">Use one Mutopia login for your pet-parent account and your salon workspace. Salon access adds a work area to your account.</p>
        </div>
        <span className="rounded-full border border-[#D8E8D9] bg-[#F1F8F1] px-3 py-1.5 text-xs font-bold text-[#416B4A]">Front-end preview</span>
      </div>

      <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 text-xs leading-5 text-[#58715D]">
        {fromScan
          ? "You came from a grooming handoff. In the finished flow, your submitted report will stay saved and can be linked to this salon after setup. This preview does not create an account or link a report."
          : "This walkthrough shows the planned salon account setup. It does not create an account or save salon details."}
      </div>

      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Salon setup progress">
        {steps.map((label, index) => {
          const number = index + 1;
          const active = step === number;
          const complete = step > number;
          return <li key={label} className={`flex items-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold sm:px-4 ${active ? "border-[#91B69A] bg-[#EAF4EA] text-[#315B42]" : complete ? "border-[#D8E8D9] bg-white text-[#416B4A]" : "border-[#E7EEE7] bg-white text-[#87968A]"}`}><span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] ${active ? "bg-[#3F7652] text-white" : complete ? "bg-[#E3F0E3] text-[#416B4A]" : "bg-[#F1F4F1] text-[#87968A]"}`}>{complete ? <Check className="size-3.5" aria-hidden="true" /> : number}</span><span>{label}</span></li>;
        })}
      </ol>

      {step === 1 && (
        <section className="rounded-2xl border border-[#E1EAE1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#4F8060]"><CircleUserRound className="size-5" aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Step 1</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">How will you use Mutopia?</h2></div></div>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-[#66796A]">A business owner can keep the same login for personal pet care and salon work. Choose the account path that fits you.</p>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <button type="button" aria-pressed={accountPath === "existing"} onClick={() => setAccountPath("existing")} className={`rounded-xl border p-4 text-left transition-colors ${accountPath === "existing" ? "border-[#7EAA82] bg-[#F2F8F2]" : "border-[#E1EAE1] hover:border-[#A9C8AD]"}`}><span className="text-sm font-bold text-[#315B42]">I already have a Mutopia account</span><span className="mt-1 block text-xs leading-5 text-[#718174]">Sign in, then add salon access to this account.</span></button>
            <button type="button" aria-pressed={accountPath === "new"} onClick={() => setAccountPath("new")} className={`rounded-xl border p-4 text-left transition-colors ${accountPath === "new" ? "border-[#7EAA82] bg-[#F2F8F2]" : "border-[#E1EAE1] hover:border-[#A9C8AD]"}`}><span className="text-sm font-bold text-[#315B42]">I’m new to Mutopia</span><span className="mt-1 block text-xs leading-5 text-[#718174]">Create a personal login, then set up your salon workspace.</span></button>
          </div>
          {error && <p role="alert" className="mt-4 text-xs font-medium text-[#B42318]">{error}</p>}
          <div className="mt-6 flex justify-end"><button type="button" onClick={() => { if (!accountPath) { setError("Choose an account path to continue."); return; } setError(""); setStep(2); }} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Continue<ArrowRight className="size-4" aria-hidden="true" /></button></div>
        </section>
      )}

      {step === 2 && (
        <section className="rounded-2xl border border-[#E1EAE1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#4F8060]"><Building2 className="size-5" aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Step 2</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Tell us about your salon</h2></div></div>
          <p className="mt-3 text-sm leading-6 text-[#66796A]">These details identify your business in pet visit records and local promotions.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#45634D]">Salon name *<input value={profile.businessName} onChange={(event) => updateProfile("businessName", event.target.value)} maxLength={160} placeholder="e.g. Cedar Paws Studio" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42]" /></label>
            <label className="text-xs font-semibold text-[#45634D]">Business contact email *<input type="email" value={profile.contactEmail} onChange={(event) => updateProfile("contactEmail", event.target.value)} maxLength={254} placeholder="salon@example.com" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42]" /></label>
            <label className="text-xs font-semibold text-[#45634D] sm:col-span-2">Address <span className="font-normal text-[#829184]">(optional)</span><input value={profile.address} onChange={(event) => updateProfile("address", event.target.value)} maxLength={255} placeholder="Street address" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42]" /></label>
            <label className="text-xs font-semibold text-[#45634D] sm:col-span-2">Service area<input value={profile.serviceArea} onChange={(event) => updateProfile("serviceArea", event.target.value)} maxLength={120} placeholder="e.g. Vancouver and Burnaby" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42]" /></label>
          </div>
          {error && <p role="alert" className="mt-4 text-xs font-medium text-[#B42318]">{error}</p>}
          <div className="mt-6 flex justify-between gap-3"><button type="button" onClick={() => { setError(""); setStep(1); }} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#3F7652]"><ArrowLeft className="size-4" aria-hidden="true" />Back</button><button type="button" onClick={continueToReview} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Review details<ArrowRight className="size-4" aria-hidden="true" /></button></div>
        </section>
      )}

      {step === 3 && (
        <section className="rounded-2xl border border-[#E1EAE1] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#4F8060]"><Check className="size-5" aria-hidden="true" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Step 3</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Review your salon setup</h2></div></div>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Mutopia account</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">{accountPath === "existing" ? "Use existing account" : "Create a new account"}</dd></div><div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Partner type</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">In-store grooming salon</dd></div><div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Salon</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">{profile.businessName}</dd></div><div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Contact</dt><dd className="mt-1 break-all text-sm font-semibold text-[#315B42]">{profile.contactEmail}</dd></div><div className="rounded-xl bg-[#F7FBF7] p-4 sm:col-span-2"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Area & address</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">{profile.serviceArea || "Area not added"}{profile.address ? ` · ${profile.address}` : " · Address not added"}</dd></div></dl>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 text-xs leading-5 text-[#58715D]"><PawPrint className="mt-0.5 size-4 shrink-0" aria-hidden="true" />The future Salon workspace will organize pets and visit reports for your business, and let you prepare local offers for pet families.</div>
          <div className="mt-6 flex justify-between gap-3"><button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#3F7652]"><ArrowLeft className="size-4" aria-hidden="true" />Edit details</button><button type="button" onClick={openWorkspace} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Open workspace preview<ArrowRight className="size-4" aria-hidden="true" /></button></div>
        </section>
      )}
    </AccountContentContainer>
  );
}
