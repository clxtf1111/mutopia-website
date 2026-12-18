import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Bell, HeartPulse, Sparkles, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { Icon } from "@/components/common/Icon";
import { buildImageUrl, getPetDailyLog, type PetOut } from "@/lib/api";
import CompanionConversation, { type CompanionScenario } from "./CompanionConversation";

const previewPets: PetOut[] = [{ id: -1, name: "Mochi", pet_type: "Dog", breed: "Cavapoo", birthday: "2021-05-14", gender: "Female", primary_photo: null, photos: [] }];
const validScenarios: CompanionScenario[] = ["daily", "spending", "grooming", "medical"];

function localDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function PetAvatar({ pet }: { pet: PetOut }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  return <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAF4EA] text-[#3F7652]">{photo ? <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" /> : <Icon name="pet" className="size-5" aria-hidden="true" />}</span>;
}

export default function Companion({ previewMode = false, initialScenario: initialScenarioProp }: { previewMode?: boolean; initialScenario?: CompanionScenario }) {
  const [searchParams] = useSearchParams();
  const { pets: accountPets, isLoadingPets: accountIsLoadingPets, fetchPets } = useAccountStore();
  const pets = previewMode ? previewPets : accountPets;
  const isLoadingPets = previewMode ? false : accountIsLoadingPets;
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const [hasCheckedPets, setHasCheckedPets] = useState(false);
  const [todayCheckIn, setTodayCheckIn] = useState<"loading" | "saved" | "missing" | "unavailable">(previewMode ? "missing" : "loading");
  const [arrivalPreviewOpen, setArrivalPreviewOpen] = useState(false);
  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);
  const routeScenario = searchParams.get("scenario");
  const initialScenario = initialScenarioProp ?? (validScenarios.includes(routeScenario as CompanionScenario) ? routeScenario as CompanionScenario : "daily");

  useEffect(() => {
    if (previewMode) {
      setHasCheckedPets(true);
      return;
    }
    let active = true;
    void fetchPets().finally(() => { if (active) setHasCheckedPets(true); });
    return () => { active = false; };
  }, [fetchPets, previewMode]);

  useEffect(() => {
    if (!activePetId && pets.length > 0) setActivePetId(pets[0].id);
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) setActivePetId(pets[0]?.id ?? null);
  }, [pets, activePetId]);

  useEffect(() => {
    if (!activePetId) return;
    if (previewMode) {
      setTodayCheckIn("missing");
      return;
    }
    let active = true;
    setTodayCheckIn("loading");
    getPetDailyLog(activePetId, localDateString())
      .then((entry) => { if (active) setTodayCheckIn(entry ? "saved" : "missing"); })
      .catch(() => { if (active) setTodayCheckIn("unavailable"); });
    return () => { active = false; };
  }, [activePetId, previewMode]);

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        {previewMode && <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-2 text-xs font-semibold text-[#58715D]"><span>Local design preview · sample pet data only · no conversation or care record is sent or saved</span><Link to="/preview/care-history" className="inline-flex items-center gap-1 text-[#3F7652]">Open Care History preview <ArrowRight className="size-3.5" aria-hidden="true" /></Link></div>}
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Sparkles className="size-4" aria-hidden="true" /> Your pet’s care space</p>
            <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Pet Companion</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Talk naturally. I’ll ask one thing at a time, help keep each note with the right pet, and bring important updates to you.</p>
          </div>
          <Link to="/account/pets" className="inline-flex items-center gap-2 self-start rounded-lg px-1 py-2 text-sm font-semibold text-[#3F7652] hover:text-[#315F42] sm:self-auto">Pet records <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>

        {pets.length > 0 && <div className="mb-4 flex gap-2 overflow-x-auto pb-1" aria-label="Choose a pet">{pets.map((pet) => { const selected = activePetId === pet.id; return <button key={pet.id} type="button" onClick={() => setActivePetId(pet.id)} aria-pressed={selected} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold ${selected ? "border-[#77A581] bg-[#EAF4EA] text-[#315B42]" : "border-[#E1E8E1] bg-white text-[#6D7D70] hover:border-[#77A581]"}`}><PetAvatar pet={pet} /><span>{pet.name}</span></button>; })}</div>}

        {!activePet && !isLoadingPets && hasCheckedPets ? <section className="rounded-2xl border border-[#D8E8D9] bg-white px-6 py-12 text-center shadow-sm"><span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-[#EAF4EA] text-[#3F7652]"><Icon name="pet" className="size-7" aria-hidden="true" /></span><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Add a pet to get started</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#66796A]">I’ll keep conversations and care history organized around each pet.</p><Link to="/account/pets/new" className="mt-5 inline-flex rounded-lg bg-[#3F7652] px-5 py-3 text-sm font-bold text-white hover:bg-[#315F42]">Add a pet</Link></section> : null}

        {activePet && <>
          <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(230px,.8fr)]">
            <section className="rounded-xl border border-[#D8E8D9] bg-white p-4" aria-live="polite"><div className="flex items-start gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#3F7652]"><HeartPulse className="size-4" aria-hidden="true" /></span><div className="min-w-0 flex-1"><h2 className="text-sm font-bold text-[#315B42]">{todayCheckIn === "saved" ? `${activePet.name} has a check-in for today` : todayCheckIn === "missing" ? `How is ${activePet.name} doing today?` : todayCheckIn === "loading" ? "Checking today’s care notes…" : "Your daily care check-in"}</h2><p className="mt-1 text-xs leading-5 text-[#687B6C]">{todayCheckIn === "saved" ? "You can review the saved note in Care History." : todayCheckIn === "missing" ? "I haven’t seen today’s note yet. A few quick replies can cover appetite, stool, mood, and activity." : todayCheckIn === "unavailable" ? "I couldn’t check whether a note is saved. You can still open a conversation." : "Your companion checks the selected pet’s record before suggesting a daily check-in."}</p></div></div>{todayCheckIn === "missing" && <Link to={previewMode ? "/preview/pet-companion?scenario=daily" : "/account/companion?scenario=daily"} className="ml-12 mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Start today’s check-in <ArrowRight className="size-3.5" aria-hidden="true" /></Link>}{todayCheckIn === "saved" && !previewMode && <Link to="/account/reports" className="ml-12 mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Open Care History <ArrowRight className="size-3.5" aria-hidden="true" /></Link>}</section>
            <section className="flex items-center justify-between gap-3 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4"><div className="flex items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-[#4E8060]"><Bell className="size-4" aria-hidden="true" /></span><div><h2 className="text-sm font-bold text-[#315B42]">Care updates</h2><p className="mt-1 text-xs leading-5 text-[#687B6C]">Visit updates, reminders, and summaries</p></div></div><Link to="/account/notifications" aria-label="Open care updates" className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#3F7652] hover:bg-white"><ArrowRight className="size-4" aria-hidden="true" /></Link></section>
          </div>

          {previewMode && <div className="mb-4 grid gap-2 sm:grid-cols-3" aria-label="Example proactive updates"><Link to="/preview/pet-companion?scenario=grooming" className="rounded-lg border border-[#D8E8D9] bg-[#F7FBF7] px-3 py-2 text-left hover:border-[#A9C9AE]"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Sample reminder</p><p className="mt-1 text-xs font-semibold text-[#58715D]">Grooming may be due soon</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#3F7652]">Explore options <ArrowRight className="size-3" /></span></Link><Link to="/preview/care-history?tab=summary" className="rounded-lg border border-[#D8E8D9] bg-[#F7FBF7] px-3 py-2 text-left hover:border-[#A9C9AE]"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Sample update</p><p className="mt-1 text-xs font-semibold text-[#58715D]">Two-week Care Summary ready</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#3F7652]">Read summary <ArrowRight className="size-3" /></span></Link><button type="button" onClick={() => setArrivalPreviewOpen(true)} className="rounded-lg border border-[#D8E8D9] bg-[#F7FBF7] px-3 py-2 text-left hover:border-[#A9C9AE]"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Sample booking</p><p className="mt-1 text-xs font-semibold text-[#58715D]">Your groomer is on the way</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#3F7652]">View update <ArrowRight className="size-3" /></span></button></div>}

          <CompanionConversation key={`${activePet.id}-${initialScenario}`} pet={activePet} pets={pets} previewMode={previewMode} initialScenario={initialScenario} todayCheckIn={todayCheckIn} onDailySaved={() => setTodayCheckIn("saved")} />
        </>}
        {previewMode && arrivalPreviewOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setArrivalPreviewOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="arrival-preview-title" className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Sample booking update</p><h2 id="arrival-preview-title" className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">Your groomer is on the way</h2></div><button type="button" onClick={() => setArrivalPreviewOpen(false)} aria-label="Close booking update" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" aria-hidden="true" /></button></div><p className="mt-3 text-sm leading-6 text-[#66796A]">This preview shows how a booking status update can open from Pet Companion. No live order is attached to this sample.</p><div className="mt-4 rounded-xl bg-[#F7FBF7] p-3"><p className="text-xs font-semibold text-[#315B42]">Mochi · At Your Door Grooming</p><p className="mt-1 text-xs text-[#718174]">Status: On the way · sample only</p></div><div className="mt-5 flex justify-end"><button type="button" onClick={() => setArrivalPreviewOpen(false)} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Close</button></div></section></div>}
      </AccountContentContainer>
    </div>
  );
}
