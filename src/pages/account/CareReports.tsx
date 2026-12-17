import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CalendarDays, Camera, Check, FileHeart, HeartPulse, PawPrint, Receipt, Scissors, Stethoscope, Store } from "lucide-react";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { Icon } from "@/components/common/Icon";
import { buildImageUrl, type PetOut } from "@/lib/api";

function ExampleBadge() {
  return <span className="rounded-full bg-[#E6F2E7] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">Example</span>;
}

function PetAvatar({ pet }: { pet: PetOut }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  return <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAF4EA] text-[#3F7652]">{photo ? <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" /> : <Icon name="pet" className="size-5" aria-hidden="true" />}</span>;
}

export default function CareReports() {
  const [searchParams] = useSearchParams();
  const { pets, isLoadingPets, fetchPets } = useAccountStore();
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);

  useEffect(() => { void fetchPets(); }, [fetchPets]);
  useEffect(() => {
    if (!activePetId && pets.length > 0) setActivePetId(pets[0].id);
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) setActivePetId(pets[0]?.id ?? null);
  }, [pets, activePetId]);
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab !== "grooming" && tab !== "medical") return;
    document.getElementById(`${tab}-visits`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [searchParams]);

  const petName = activePet?.name ?? "your pet";

  return (
    <div className="flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <div className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><PawPrint className="size-4" aria-hidden="true" /> Pet-specific care records</p>
            <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Care History</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Choose a pet to see their individual medical and grooming visit summaries. The two-week Care Summary brings those records and daily notes together.</p>
          </div>
          <Link to="/account/orders" className="inline-flex items-center gap-2 self-start py-2 text-sm font-semibold text-[#3F7652] hover:text-[#315F42] sm:self-auto">View orders <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">Design preview: sample reports only. The cadence is every two weeks; notes and generated reports are not saved yet. Pet medical and grooming records follow the pet profile if ownership changes.</div>

        {pets.length > 0 && <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Choose a pet">{pets.map((pet) => { const selected = activePetId === pet.id; return <button key={pet.id} type="button" onClick={() => setActivePetId(pet.id)} aria-pressed={selected} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold ${selected ? "border-[#77A581] bg-[#EAF4EA] text-[#315B42]" : "border-[#E1E8E1] bg-white text-[#6D7D70] hover:border-[#77A581]"}`}><PetAvatar pet={pet} /><span>{pet.name}</span></button>; })}</div>}

        {!activePet && !isLoadingPets && <div className="mb-5 rounded-xl border border-dashed border-[#C8DCCB] bg-white p-4 text-sm text-[#66796A]">Add a pet profile to keep medical and grooming history organized by animal.</div>}

        <article className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><CalendarDays className="size-4" aria-hidden="true" /> Care summary · Every 2 weeks · Example</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">{petName}’s recent care at a glance</h2></div><ExampleBadge /></div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[#66796A]">A concise recap of daily observations and this pet’s medical and grooming visits. Household pet spending can be reviewed separately and is not assigned to one animal.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl bg-[#F5FAF5] p-4"><p className="text-xs font-semibold text-[#69806D]">Daily check-ins</p><p className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">4 days</p><p className="mt-1 text-xs text-[#6D7E70]">Appetite, stool, mood, activity</p></div>
            <div className="rounded-xl bg-[#F5FAF5] p-4"><p className="text-xs font-semibold text-[#69806D]">Medical visits</p><p className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">1 visit</p><p className="mt-1 text-xs text-[#6D7E70]">Visit summary with clinic details</p></div>
            <div className="rounded-xl bg-[#F5FAF5] p-4"><p className="text-xs font-semibold text-[#69806D]">Grooming visits</p><p className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">1 visit</p><p className="mt-1 text-xs text-[#6D7E70]">Salon or At Your Door Grooming</p></div>
            <div className="rounded-xl bg-[#EDF6ED] p-4"><p className="text-xs font-semibold text-[#58715D]">Suggested next step</p><p className="mt-1 text-sm font-bold text-[#315B42]">Keep tracking digestion</p><p className="mt-1 text-xs text-[#66796A]">A reminder to observe, not a diagnosis</p></div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8F0E8] pt-4"><div className="flex items-start gap-2 text-xs leading-5 text-[#66796A]"><Check className="mt-0.5 size-4 shrink-0 text-[#548161]" aria-hidden="true" /><span>Each visit keeps its own detail and source. You can review it before it appears in a Care Summary.</span></div><Link to="/account/companion" className="inline-flex items-center gap-2 text-sm font-bold text-[#3F7652] hover:text-[#315F42]">Add a care record <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
        </article>

        <section id="medical-visits" className="mt-7 scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Individual visit reports</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Medical visit summaries</h2><p className="mt-1 text-sm text-[#66796A]">A structured history of clinic visits, diagnoses, tests, medication, and follow-up for {petName}.</p></div><Link to="/account/companion" className="text-sm font-semibold text-[#3F7652]">Record a clinic visit <ArrowRight className="inline size-4" aria-hidden="true" /></Link></div>
          <article className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Stethoscope className="size-4" aria-hidden="true" /> Example visit · Dec 3</p><h3 className="font-comfortaa text-lg font-bold text-[#315B42]">Clinic visit summary</h3><p className="mt-1 text-sm text-[#66796A]">Westside Animal Hospital · Reason: digestive upset · Sample pet</p></div><ExampleBadge /></div>
            <div className="mt-5 grid gap-3 md:grid-cols-2"><div className="rounded-xl bg-[#F7FBF7] p-4"><h4 className="flex items-center gap-2 font-comfortaa text-sm font-bold text-[#315B42]"><HeartPulse className="size-4" aria-hidden="true" /> Visit notes</h4><p className="mt-2 text-sm leading-6 text-[#66796A]">Owner noticed a lower appetite and softer stool. The clinic examined {petName} and recommended monitoring hydration and meals.</p></div><div className="rounded-xl bg-[#F7FBF7] p-4"><h4 className="font-comfortaa text-sm font-bold text-[#315B42]">Diagnosis & treatment</h4><p className="mt-2 text-sm leading-6 text-[#66796A]">No urgent finding noted in this example. A short course of prescribed treatment and a gradual diet transition were discussed.</p></div><div className="rounded-xl bg-[#F7FBF7] p-4"><h4 className="font-comfortaa text-sm font-bold text-[#315B42]">Medication & follow-up</h4><p className="mt-2 text-sm leading-6 text-[#66796A]">Follow the clinic’s instructions. Recheck if symptoms continue or worsen.</p></div><div className="rounded-xl bg-[#F7FBF7] p-4"><h4 className="flex items-center gap-2 font-comfortaa text-sm font-bold text-[#315B42]"><Camera className="size-4" aria-hidden="true" /> Clinic documents</h4><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-lg bg-white px-3 py-2 text-xs text-[#5C715F]">Visit notes · Example.pdf</span><span className="rounded-lg bg-white px-3 py-2 text-xs text-[#5C715F]">Prescription · Example.jpg</span></div></div></div>
            <div className="mt-4 flex items-center gap-2 text-xs leading-5 text-[#6D7E70]"><FileHeart className="size-4 shrink-0 text-[#548161]" aria-hidden="true" />This visit report belongs to {petName}’s healthcare history and can be included in a future Care Summary.</div>
          </article>
          <article className="mt-3 rounded-xl border border-[#E2ECE2] bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Health timeline</p><h3 className="mt-1 font-comfortaa font-bold text-[#315B42]">Earlier clinic records</h3><p className="mt-1 text-xs text-[#66796A]">Past diagnoses, test results, and medicines stay attached to this pet profile.</p></div><ExampleBadge /></div></article>
        </section>

        <section id="grooming-visits" className="mt-7 scroll-mt-24">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Individual visit reports</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Grooming visit summaries</h2><p className="mt-1 text-sm text-[#66796A]">A separate summary for each completed salon or At Your Door Grooming visit.</p></div><Link to="/account/orders" className="text-sm font-semibold text-[#3F7652]">View grooming orders <ArrowRight className="inline size-4" aria-hidden="true" /></Link></div>
          <article className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Scissors className="size-4" aria-hidden="true" /> Example visit · Nov 27</p><h3 className="font-comfortaa text-lg font-bold text-[#315B42]">Grooming summary</h3><p className="mt-1 text-sm text-[#66796A]">Cedar Paws Studio · In-store salon · Sample pet</p></div><ExampleBadge /></div>
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(220px,.8fr)]"><div className="space-y-3"><div className="rounded-xl bg-[#F7FBF7] p-4"><h4 className="font-comfortaa text-sm font-bold text-[#315B42]">Coat & skin</h4><p className="mt-2 text-sm leading-6 text-[#66796A]">Coat looked healthy. The groomer noted mild dryness near the shoulders and suggested gentle brushing between visits.</p></div><div className="rounded-xl bg-[#F7FBF7] p-4"><h4 className="font-comfortaa text-sm font-bold text-[#315B42]">Care observations</h4><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-white px-3 py-1.5 text-xs text-[#5C715F]">Ears checked</span><span className="rounded-full bg-white px-3 py-1.5 text-xs text-[#5C715F]">Paws checked</span><span className="rounded-full bg-white px-3 py-1.5 text-xs text-[#5C715F]">Aftercare note</span></div></div><div className="flex items-center gap-2 text-xs text-[#6D7E70]"><Store className="size-3.5" aria-hidden="true" />From this salon visit; added to a future Care Summary.</div></div><aside className="rounded-xl border border-[#E2ECE2] p-4"><div className="flex items-center gap-2 text-sm font-semibold text-[#315B42]"><Camera className="size-4 text-[#4F8060]" aria-hidden="true" /> Visit photos</div><div className="mt-3 grid grid-cols-3 gap-2" aria-label="Example grooming photos">{[1, 2, 3].map((photo) => <div key={photo} className="flex aspect-square items-center justify-center rounded-lg bg-[#EAF4EA] text-[#5E8A68]"><FileHeart className="size-5" aria-hidden="true" /></div>)}</div><p className="mt-3 text-xs leading-5 text-[#66796A]">Photos and notes belong to this visit.</p></aside></div>
          </article>
          <article className="mt-3 rounded-xl border border-[#E2ECE2] bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Another example</p><h3 className="mt-1 font-comfortaa font-bold text-[#315B42]">At Your Door Grooming · Oct 16</h3><p className="mt-1 text-xs text-[#66796A]">Provider and service type stay with the visit; owner-shared history can travel with the pet profile.</p></div><ExampleBadge /></div></article>
        </section>

        <section className="mt-6 rounded-xl border border-[#E2ECE2] bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-start gap-2"><Receipt className="mt-0.5 size-4 shrink-0 text-[#548161]" aria-hidden="true" /><p className="text-sm leading-6 text-[#66796A]"><strong className="text-[#315B42]">Household Pet Spending</strong> keeps receipts across all your pets together, without assigning mixed purchases to one animal.</p></div><Link to="/account/expenses" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#3F7652]">View spending <ArrowRight className="size-4" aria-hidden="true" /></Link></div></section>
      </AccountContentContainer>
    </div>
  );
}
