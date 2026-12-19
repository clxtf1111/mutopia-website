import { ArrowRight, Building2, Clock3, HeartHandshake, Store } from "lucide-react";
import { Link } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import IdentitySwitchAction from "@/components/account/IdentitySwitchAction";

const partnerTypes = [
  ["veterinary", "Veterinary clinic"],
  ["daycare", "Daycare"],
  ["boarding", "Boarding"],
  ["training", "Training"],
  ["pet_retail", "Pet retail"],
  ["activity", "Pet activities & events"],
  ["other_service", "Other pet service"],
] as const;

export default function PartnerTypeSelectionPreview() {
  return (
    <AccountContentContainer className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-6 sm:py-12">
      <div className="mb-7 max-w-3xl">
        <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><HeartHandshake className="size-4" aria-hidden="true" /> Mutopia for care partners</p>
        <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-3xl">Choose how you work with pet families</h1>
        <p className="mt-3 text-sm leading-6 text-[#66796A]">Partner type sets up the right workspace for your service. Your customer login stays the same; the partner workspace is an additional work area.</p>
      </div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 text-sm leading-6 text-[#58715D]">
        Salon and local pet-service partner workspaces are available here. Independent at-your-door groomers keep using the existing groomer application and booking dashboard.
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#4F8060]"><Building2 className="size-5" aria-hidden="true" /></span>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Existing service type</p>
          <h2 className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">Independent mobile groomer</h2>
          <p className="mt-2 text-sm leading-6 text-[#66796A]">For groomers who travel to a pet’s home. Apply through the current groomer process; after approval, use the existing booking, work, and earnings dashboard.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <IdentitySwitchAction mode="customer" targetPath="/groomer/dashboard" />
            <Link to="/groomer/dashboard" className="inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Open existing groomer dashboard <ArrowRight className="size-3.5" aria-hidden="true" /></Link>
          </div>
        </article>

        <article className="rounded-2xl border-2 border-[#91B69A] bg-[#F7FBF7] p-5 shadow-sm sm:p-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-[#E0EFE1] text-[#3F7652]"><Store className="size-5" aria-hidden="true" /></span>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Available partner workspace</p>
          <h2 className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">In-store grooming salon</h2>
          <p className="mt-2 text-sm leading-6 text-[#66796A]">For a physical salon. No online booking flow here: scan the owner’s pet QR at handoff, complete the grooming check, and save a visit summary to the pet record.</p>
          <Link to={`/partner/setup${window.location.search}`} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Set up salon workspace <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </article>
      </div>

      <section className="mt-6 rounded-2xl border border-[#E3ECE3] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2 text-[#58715D]"><Clock3 className="size-4" aria-hidden="true" /><h2 className="font-comfortaa text-sm font-bold">Other local pet-service partners</h2></div>
        <p className="mt-2 text-sm leading-6 text-[#66796A]">These partner accounts can publish local services, products, and activities and use Boost Credits. Pet health records and salon handoff reports are not included in this workspace.</p>
        <div className="mt-3 flex flex-wrap gap-2">{partnerTypes.map(([value, label]) => <Link key={value} to={`/partner/setup?partner_type=${value}${window.location.search.replace(/^\?/, "&")}`} className="rounded-full border border-[#CFE0D0] bg-[#FBFDFB] px-3 py-1.5 text-xs font-semibold text-[#3F7652] hover:bg-[#F1F8F1]">{label}</Link>)}</div>
      </section>
    </AccountContentContainer>
  );
}
