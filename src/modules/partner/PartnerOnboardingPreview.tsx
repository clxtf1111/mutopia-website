import { useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, CircleUserRound, PawPrint, Store } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

type AccountPath = "existing" | "new";
type SalonProfile = { businessName: string; contactEmail: string; address: string; serviceArea: string };

const steps = [
  { full: "Account", short: "Account" },
  { full: "Salon details", short: "Details" },
  { full: "Review", short: "Review" },
];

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
    <div className="min-h-screen bg-[#FAF7F4]">
      <AccountContentContainer className="mx-auto w-full max-w-4xl px-4 py-7 pb-14 sm:px-6 sm:py-11">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]">
              <Store className="size-4" aria-hidden="true" /> Salon partner setup
            </p>
            <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-3xl">Set up your salon workspace</h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-6 text-[#66796A]">
              Use one Mutopia login for your pet-parent account and your salon workspace. Salon access adds a dedicated work area to your account.
            </p>
          </div>
          <span className="rounded-full border border-[#D4E4D6] bg-[#F1F8F1] px-3 py-1.5 text-xs font-bold text-[#3F6B4D]">
            Front-end preview
          </span>
        </div>

        <ol className="mb-5 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Salon setup progress">
          {steps.map((item, index) => {
            const number = index + 1;
            const active = step === number;
            const complete = step > number;
            return (
              <li
                key={item.full}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs font-semibold sm:justify-start sm:gap-2.5 sm:px-4 sm:py-3 ${
                  active
                    ? "border-[#3F7652] bg-[#EAF4EA] text-[#315B42]"
                    : complete
                      ? "border-[#CFE0D0] bg-white text-[#3F6B4D]"
                      : "border-[#E3EBE4] bg-white text-[#87968A]"
                }`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold sm:size-6 ${
                    active
                      ? "bg-[#3F7652] text-white"
                      : complete
                        ? "bg-[#DCECDD] text-[#315B42]"
                        : "bg-[#F1F4F1] text-[#87968A]"
                  }`}
                >
                  {complete ? <Check className="size-3.5" aria-hidden="true" /> : number}
                </span>
                <span className="truncate sm:hidden">{item.short}</span>
                <span className="hidden truncate sm:inline">{item.full}</span>
              </li>
            );
          })}
        </ol>

        {fromScan ? (
          <div className="mb-5 rounded-2xl border border-[#CFE0D0] bg-[#F1F8F1] p-4 text-xs leading-5 text-[#3F6B4D]">
            <p className="font-semibold text-[#315B42]">Grooming report ready to link · Salon Partner benefits</p>
            <p className="mt-1 text-[#526E58]">
              Your submitted handoff report stays saved and links to this salon once setup finishes — unlock client pet records, local offers, and pet-owner referral points.
            </p>
            <p className="mt-1.5 text-[11px] text-[#6B8270]">Preview mode: does not create an account or link a live report.</p>
          </div>
        ) : (
          <div className="mb-5 rounded-xl border border-[#DCE7DD] bg-[#F7FBF7] px-4 py-3 text-xs leading-5 text-[#58715D]">
            This walkthrough shows the planned salon account setup. It does not create an account or save salon details.
          </div>
        )}

        {step === 1 && (
          <section className="rounded-2xl border border-[#DCE7DD] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#3F7652]">
                <CircleUserRound className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Step 1</p>
                <h2 className="font-comfortaa text-lg font-bold text-[#315B42]">How will you use Mutopia?</h2>
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#66796A]">
              A business owner can keep the same login for personal pet care and salon work. Choose the account path that fits you.
            </p>
            <div className="mt-5 grid gap-3 md:grid-cols-2" role="radiogroup" aria-label="Account path">
              {(
                [
                  {
                    value: "existing" as const,
                    title: "I already have a Mutopia account",
                    desc: "Sign in, then add salon access to this account.",
                  },
                  {
                    value: "new" as const,
                    title: "I’m new to Mutopia",
                    desc: "Create a personal login, then set up your salon workspace.",
                  },
                ]
              ).map((option) => {
                const selected = accountPath === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setAccountPath(option.value);
                      setError("");
                    }}
                    className={`flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                      selected
                        ? "border-[#3F7652] bg-[#F1F8F1] ring-2 ring-[#3F7652]/15"
                        : "border-[#E1EAE1] bg-white hover:border-[#94B89B] hover:bg-[#FAFDF9]"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                        selected ? "border-[#3F7652] bg-[#3F7652] text-white" : "border-[#C2D3C5] bg-white"
                      }`}
                    >
                      {selected && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-[#315B42]">{option.title}</span>
                      <span className="mt-1 block text-xs leading-5 text-[#66796A]">{option.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {error && <p role="alert" className="mt-4 text-xs font-medium text-[#B42318]">{error}</p>}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#718174]">
                {accountPath ? "Path selected — ready to enter salon details." : "Select an account path above to continue."}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (!accountPath) {
                    setError("Choose an account path to continue.");
                    return;
                  }
                  setError("");
                  setStep(2);
                }}
                className={`inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 py-2.5 text-sm font-bold text-white transition-colors sm:w-auto ${
                  accountPath
                    ? "bg-[#3F7652] shadow-sm hover:bg-[#315B42] cursor-pointer"
                    : "bg-[#9AB8A3] hover:bg-[#8AA993] cursor-pointer"
                }`}
              >
                <span>Continue</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="rounded-2xl border border-[#DCE7DD] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#3F7652]">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Step 2</p>
                <h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Tell us about your salon</h2>
              </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#66796A]">These details identify your business in pet visit records and local promotions.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#45634D]">Salon name *<input value={profile.businessName} onChange={(event) => updateProfile("businessName", event.target.value)} maxLength={160} placeholder="e.g. Cedar Paws Studio" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42] focus:border-[#3F7652] focus:outline-none" /></label>
              <label className="text-xs font-semibold text-[#45634D]">Business contact email *<input type="email" value={profile.contactEmail} onChange={(event) => updateProfile("contactEmail", event.target.value)} maxLength={254} placeholder="salon@example.com" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42] focus:border-[#3F7652] focus:outline-none" /></label>
              <label className="text-xs font-semibold text-[#45634D] sm:col-span-2">Address <span className="font-normal text-[#829184]">(optional)</span><input value={profile.address} onChange={(event) => updateProfile("address", event.target.value)} maxLength={255} placeholder="Street address" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42] focus:border-[#3F7652] focus:outline-none" /></label>
              <label className="text-xs font-semibold text-[#45634D] sm:col-span-2">Service area<input value={profile.serviceArea} onChange={(event) => updateProfile("serviceArea", event.target.value)} maxLength={120} placeholder="e.g. Vancouver and Burnaby" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#315B42] focus:border-[#3F7652] focus:outline-none" /></label>
            </div>
            {error && <p role="alert" className="mt-4 text-xs font-medium text-[#B42318]">{error}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={() => { setError(""); setStep(1); }} className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#CFE0D0] bg-white px-5 py-2.5 text-sm font-semibold text-[#315B42] hover:bg-[#F2F8F2] sm:w-auto">
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                <span>Back</span>
              </button>
              <button type="button" onClick={continueToReview} className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#3F7652] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#315B42] sm:w-auto">
                <span>Review details</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="rounded-2xl border border-[#DCE7DD] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#3F7652]">
                <Check className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Step 3</p>
                <h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Review your salon setup</h2>
              </div>
            </div>
            <dl className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Mutopia account</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">{accountPath === "existing" ? "Use existing account" : "Create a new account"}</dd></div>
              <div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Partner type</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">In-store grooming salon</dd></div>
              <div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Salon</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">{profile.businessName}</dd></div>
              <div className="rounded-xl bg-[#F7FBF7] p-4"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Contact</dt><dd className="mt-1 break-all text-sm font-semibold text-[#315B42]">{profile.contactEmail}</dd></div>
              <div className="rounded-xl bg-[#F7FBF7] p-4 sm:col-span-2"><dt className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Area & address</dt><dd className="mt-1 text-sm font-semibold text-[#315B42]">{profile.serviceArea || "Area not added"}{profile.address ? ` · ${profile.address}` : " · Address not added"}</dd></div>
            </dl>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 text-xs leading-5 text-[#58715D]">
              <PawPrint className="mt-0.5 size-4 shrink-0 text-[#3F7652]" aria-hidden="true" />
              <span>The Salon workspace organizes pets and visit reports for your business, and lets you prepare local offers for pet families.</span>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" onClick={() => setStep(2)} className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#CFE0D0] bg-white px-5 py-2.5 text-sm font-semibold text-[#315B42] hover:bg-[#F2F8F2] sm:w-auto">
                <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                <span>Edit details</span>
              </button>
              <button type="button" onClick={openWorkspace} className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#3F7652] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#315B42] sm:w-auto">
                <span>Open workspace preview</span>
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        <p className="mt-8 text-center text-[11px] text-[#8B9A8E]">
          © 2026 Mutopia · Salon partner setup preview
        </p>
      </AccountContentContainer>
    </div>
  );
}
