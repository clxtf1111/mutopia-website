import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bell, HeartPulse, Package, Sparkles, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { Icon } from "@/components/common/Icon";
import { buildImageUrl, getLocalOffers, getPetCareGoals, getPetCareSummary, getPetDailyLog, getPetSupplyItems, recordLocalOfferReach, savePetCareGoals, type LocalOfferOut, type PetCareGoalKey, type PetCareSummaryOut, type PetDailyLogOut, type PetOut, type PetSupplyItemOut } from "@/lib/api";
import CompanionConversation, { type CompanionScenario } from "./CompanionConversation";

const previewPets: PetOut[] = [{ id: -1, name: "Mochi", pet_type: "Dog", breed: "Cavapoo", birthday: "2021-05-14", gender: "Female", primary_photo: null, photos: [] }];
const validScenarios: CompanionScenario[] = ["daily", "spending", "grooming", "medical", "chat"];
const careGoalOptions: { id: PetCareGoalKey; label: string; hint: string; scenario: CompanionScenario }[] = [
  { id: "daily_routine", label: "Daily routine", hint: "Keep a simple check-in habit", scenario: "daily" },
  { id: "activity", label: "Activity", hint: "Remember walks and play", scenario: "daily" },
  { id: "feeding", label: "Appetite & feeding", hint: "Notice eating changes", scenario: "daily" },
  { id: "coat_care", label: "Coat care", hint: "Keep grooming notes handy", scenario: "grooming" },
  { id: "spending", label: "Pet spending", hint: "Keep purchase records together", scenario: "spending" },
  { id: "vet_follow_up", label: "Vet follow-up", hint: "Organize questions and visit notes", scenario: "medical" },
];

function localDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function PetAvatar({ pet }: { pet: PetOut }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  return <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAF4EA] text-[#3F7652]">{photo ? <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" /> : <Icon name="pet" className="size-5" aria-hidden="true" />}</span>;
}

function CompanionOfferCard({ offer, petId }: { offer: LocalOfferOut; petId: number }) {
  const elementRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!elementRef.current || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        if (!timer && !sent) timer = setTimeout(() => {
          sent = true;
          void recordLocalOfferReach(offer.id, petId).catch(() => undefined);
        }, 1000);
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: [0.5] });
    observer.observe(elementRef.current);
    return () => { if (timer) clearTimeout(timer); observer.disconnect(); };
  }, [offer.id, petId]);

  return <article ref={elementRef} className="rounded-xl border border-[#E1EAE1] bg-white p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="text-sm font-bold text-[#315B42]">{offer.title}</h3><p className="mt-1 text-xs font-semibold text-[#4E8060]">{offer.partner_name} · {offer.discount_label}</p><p className="mt-1 line-clamp-2 text-[11px] leading-5 text-[#718174]">{offer.description}</p></div>{offer.promoted && <span className="shrink-0 rounded-full bg-[#F1F8F1] px-2 py-1 text-[9px] font-bold text-[#58715D]">Promoted</span>}</div></article>;
}

export default function Companion({ previewMode = false, initialScenario: initialScenarioProp }: { previewMode?: boolean; initialScenario?: CompanionScenario }) {
  const [searchParams] = useSearchParams();
  const { pets: accountPets, isLoadingPets: accountIsLoadingPets, fetchPets } = useAccountStore();
  const pets = previewMode ? previewPets : accountPets;
  const isLoadingPets = previewMode ? false : accountIsLoadingPets;
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const [hasCheckedPets, setHasCheckedPets] = useState(false);
  const [todayCheckIn, setTodayCheckIn] = useState<"loading" | "saved" | "missing" | "unavailable">(previewMode ? "missing" : "loading");
  const [todayLog, setTodayLog] = useState<PetDailyLogOut | null>(null);
  const [careSummary, setCareSummary] = useState<PetCareSummaryOut | null>(null);
  const [careGoalKeys, setCareGoalKeys] = useState<PetCareGoalKey[]>([]);
  const [careGoalNotes, setCareGoalNotes] = useState("");
  const [careGoalsLoading, setCareGoalsLoading] = useState(false);
  const [careGoalsSaving, setCareGoalsSaving] = useState(false);
  const [careGoalsNotice, setCareGoalsNotice] = useState("");
  const [careGoalsError, setCareGoalsError] = useState("");
  const [lowSupplyItems, setLowSupplyItems] = useState<PetSupplyItemOut[]>([]);
  const [matchedOffers, setMatchedOffers] = useState<LocalOfferOut[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [arrivalPreviewOpen, setArrivalPreviewOpen] = useState(false);
  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);
  const routeScenario = searchParams.get("scenario");
  const requestedPetId = Number(searchParams.get("pet_id")) || null;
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
    if (requestedPetId && pets.some((pet) => pet.id === requestedPetId)) setActivePetId(requestedPetId);
  }, [requestedPetId, pets]);

  useEffect(() => {
    if (!activePetId && pets.length > 0) setActivePetId(requestedPetId && pets.some((pet) => pet.id === requestedPetId) ? requestedPetId : pets[0].id);
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) setActivePetId(pets[0]?.id ?? null);
  }, [pets, activePetId, requestedPetId]);

  useEffect(() => {
    if (!activePetId) return;
    if (previewMode) {
      setTodayCheckIn("missing");
      return;
    }
    let active = true;
    setTodayLog(null);
    setTodayCheckIn("loading");
    getPetDailyLog(activePetId, localDateString())
      .then((entry) => { if (active) { setTodayLog(entry); setTodayCheckIn(entry ? "saved" : "missing"); } })
      .catch(() => { if (active) { setTodayLog(null); setTodayCheckIn("unavailable"); } });
    return () => { active = false; };
  }, [activePetId, previewMode]);

  useEffect(() => {
    if (!activePet || previewMode) { setMatchedOffers([]); setLoadingOffers(false); return; }
    let active = true;
    setLoadingOffers(true);
    getLocalOffers(activePet.pet_type, activePet.id)
      .then((result) => {
        if (!active) return;
        setMatchedOffers([...result.items].sort((left, right) => Number(right.promoted) - Number(left.promoted) || right.created_at.localeCompare(left.created_at)).slice(0, 2));
      })
      .catch(() => { if (active) setMatchedOffers([]); })
      .finally(() => { if (active) setLoadingOffers(false); });
    return () => { active = false; };
  }, [activePet?.id, activePet?.pet_type, previewMode]);

  useEffect(() => {
    if (!activePetId || previewMode) { setLowSupplyItems([]); return; }
    let active = true;
    getPetSupplyItems()
      .then((items) => {
        if (active) setLowSupplyItems(items.filter((item) => item.is_low && (item.pet_id === null || item.pet_id === activePetId)));
      })
      .catch(() => { if (active) setLowSupplyItems([]); });
    return () => { active = false; };
  }, [activePetId, previewMode]);

  useEffect(() => {
    if (!activePetId || previewMode) { setCareSummary(null); return; }
    let active = true;
    getPetCareSummary(activePetId)
      .then((summary) => { if (active) setCareSummary(summary); })
      .catch(() => { if (active) setCareSummary(null); });
    return () => { active = false; };
  }, [activePetId, previewMode]);

  useEffect(() => {
    if (!activePetId) { setCareGoalKeys([]); setCareGoalNotes(""); return; }
    if (previewMode) {
      setCareGoalKeys(["daily_routine", "activity", "coat_care"]);
      setCareGoalNotes("");
      return;
    }
    let active = true;
    setCareGoalsLoading(true);
    setCareGoalsError("");
    getPetCareGoals(activePetId)
      .then((result) => { if (active) { setCareGoalKeys(result.goal_keys); setCareGoalNotes(result.notes); } })
      .catch((error: unknown) => { if (active) setCareGoalsError(error instanceof Error ? error.message : "Could not load care focus."); })
      .finally(() => { if (active) setCareGoalsLoading(false); });
    return () => { active = false; };
  }, [activePetId, previewMode]);

  const saveCareGoals = async () => {
    if (!activePetId || previewMode) return;
    setCareGoalsSaving(true);
    setCareGoalsError("");
    setCareGoalsNotice("");
    try {
      const saved = await savePetCareGoals(activePetId, { goal_keys: careGoalKeys, notes: careGoalNotes });
      setCareGoalKeys(saved.goal_keys);
      setCareGoalNotes(saved.notes);
      setCareGoalsNotice("Saved for this pet.");
    } catch (error) {
      setCareGoalsError(error instanceof Error ? error.message : "Could not save care focus.");
    } finally {
      setCareGoalsSaving(false);
    }
  };

  const expectedGroomingInterval = activePet?.grooming_frequency === "weekly" ? 7
    : activePet?.grooming_frequency === "bi_weekly" ? 14
      : activePet?.grooming_frequency === "monthly" ? 30 : null;
  const daysSinceGrooming = careSummary?.last_grooming_date
    ? Math.max(0, Math.floor((Date.parse(`${localDateString()}T00:00:00`) - Date.parse(`${careSummary.last_grooming_date}T00:00:00`)) / 86_400_000))
    : null;
  const groomingDue = expectedGroomingInterval !== null && daysSinceGrooming !== null && daysSinceGrooming >= expectedGroomingInterval;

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

          {!previewMode && <Link to="/account/supplies" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#D8E8D9] bg-white px-4 py-3 text-left hover:border-[#A9C9AE]"><span><span className="block text-sm font-bold text-[#315B42]">Food & care supplies</span><span className="mt-1 block text-xs text-[#687B6C]">Track what is running low and set a weekly reminder.</span></span><ArrowRight className="size-4 shrink-0 text-[#3F7652]" aria-hidden="true" /></Link>}

          {!previewMode && lowSupplyItems.length > 0 && <section className="mb-4 rounded-xl border border-[#E7DDBE] bg-[#FFFDF6] p-4" aria-live="polite"><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-[#92713B]"><Package className="size-3.5" aria-hidden="true" /> Supply check</p><h2 className="mt-1 text-sm font-bold text-[#5D4A2E]">Some supplies may need a refill</h2><p className="mt-1 text-xs leading-5 text-[#74664C]">{lowSupplyItems.slice(0, 3).map((item) => `${item.name} (${item.quantity} ${item.unit})`).join(" · ")}{lowSupplyItems.length > 3 ? ` · +${lowSupplyItems.length - 3} more` : ""}</p><Link to="/account/supplies" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#725A2F]">Review your list <ArrowRight className="size-3.5" aria-hidden="true" /></Link></section>}

          {!previewMode && groomingDue && <section className="mb-4 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4" aria-live="polite"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Grooming reminder</p><h2 className="mt-1 text-sm font-bold text-[#315B42]">It has been {daysSinceGrooming} days since {activePet.name}’s last recorded grooming.</h2><p className="mt-1 text-xs leading-5 text-[#687B6C]">That is around {expectedGroomingInterval} days or more, based on the grooming frequency in this pet profile.</p><Link to="/account/companion?scenario=grooming" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">Review grooming options <ArrowRight className="size-3.5" aria-hidden="true" /></Link></section>}

          {previewMode && <div className="mb-4 grid gap-2 sm:grid-cols-3" aria-label="Example proactive updates"><Link to="/preview/pet-companion?scenario=grooming" className="rounded-lg border border-[#D8E8D9] bg-[#F7FBF7] px-3 py-2 text-left hover:border-[#A9C9AE]"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Sample reminder</p><p className="mt-1 text-xs font-semibold text-[#58715D]">Grooming may be due soon</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#3F7652]">Explore options <ArrowRight className="size-3" /></span></Link><Link to="/preview/care-history?tab=summary" className="rounded-lg border border-[#D8E8D9] bg-[#F7FBF7] px-3 py-2 text-left hover:border-[#A9C9AE]"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Sample update</p><p className="mt-1 text-xs font-semibold text-[#58715D]">Two-week Care Summary ready</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#3F7652]">Read summary <ArrowRight className="size-3" /></span></Link><button type="button" onClick={() => setArrivalPreviewOpen(true)} className="rounded-lg border border-[#D8E8D9] bg-[#F7FBF7] px-3 py-2 text-left hover:border-[#A9C9AE]"><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Sample booking</p><p className="mt-1 text-xs font-semibold text-[#58715D]">Your groomer is on the way</p><span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold text-[#3F7652]">View update <ArrowRight className="size-3" /></span></button></div>}

          {todayLog && !previewMode && (todayLog.appetite_status === "changed" || todayLog.stool_status === "changed" || todayLog.mood_status === "different") && <section className="mb-4 rounded-xl border border-[#E9DFC9] bg-[#FFFCF5] p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-[#92713B]">From today’s note</p><h2 className="mt-1 text-sm font-bold text-[#5D4A2E]">You noticed a change with {activePet.name}</h2><div className="mt-2 space-y-1 text-xs leading-5 text-[#74664C]">{todayLog.appetite_status === "changed" && <p><strong>Appetite:</strong> {todayLog.appetite_details || "Marked as changed"}</p>}{todayLog.stool_status === "changed" && <p><strong>Stool:</strong> {todayLog.stool_details || "Marked as changed"}</p>}{todayLog.mood_status === "different" && <p><strong>Mood or behaviour:</strong> {todayLog.mood_details || "Marked as different"}</p>}</div><p className="mt-2 text-[11px] leading-5 text-[#74664C]">If this continues or worries you, you can add a medical visit note or contact your veterinarian.</p><div className="mt-2 flex flex-wrap gap-3"><Link to="/account/reports" className="text-xs font-bold text-[#725A2F]">Review Care History <ArrowRight className="inline size-3.5" aria-hidden="true" /></Link><Link to="/account/companion?scenario=medical" className="text-xs font-bold text-[#725A2F]">Add a medical visit note <ArrowRight className="inline size-3.5" aria-hidden="true" /></Link></div></section>}
          <section className="mb-4 rounded-xl border border-[#D8E8D9] bg-white p-4" aria-labelledby="care-goals-title">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">Companion settings · {activePet.name}</p><h2 id="care-goals-title" className="mt-1 text-sm font-bold text-[#315B42]">What would you like to focus on?</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-[#687B6C]">Choose a few care goals. Companion will bring the matching record entry forward. These settings stay with this pet and are not used for offers or sent with free-form AI chat.</p></div><span role="status" className="text-[10px] text-[#718174]">{careGoalsLoading ? "Loading…" : careGoalsNotice || (previewMode ? "Sample preferences" : "Saved per pet")}</span></div>
            {careGoalsError && <p role="alert" className="mt-2 text-xs text-[#9B4E35]">{careGoalsError}</p>}
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{careGoalOptions.map((goal) => {
              const selected = careGoalKeys.includes(goal.id);
              return <button key={goal.id} type="button" disabled={careGoalsLoading || previewMode} aria-pressed={selected} onClick={() => { setCareGoalsNotice(""); setCareGoalKeys((current) => selected ? current.filter((key) => key !== goal.id) : [...current, goal.id]); }} className={`rounded-lg border px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-70 ${selected ? "border-[#91B69A] bg-[#F1F8F1]" : "border-[#E1EAE1] bg-white"}`}><span className="block text-xs font-bold text-[#315B42]">{selected ? "✓ " : "+ "}{goal.label}</span><span className="mt-1 block text-[10px] text-[#718174]">{goal.hint}</span></button>;
            })}</div>
            {careGoalKeys.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{careGoalOptions.filter((goal) => careGoalKeys.includes(goal.id)).map((goal) => <Link key={goal.id} to={`${previewMode ? "/preview/pet-companion" : "/account/companion"}?scenario=${goal.scenario}&pet_id=${activePet.id}`} className="rounded-full bg-[#EAF4EA] px-3 py-1.5 text-[10px] font-bold text-[#3F7652]">Open {goal.label.toLowerCase()} entry <ArrowRight className="ml-1 inline size-3" aria-hidden="true" /></Link>)}</div>}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"><label className="block flex-1 text-[11px] font-semibold text-[#58715D]">Optional note for your own Companion prompts<textarea rows={2} maxLength={600} value={careGoalNotes} disabled={previewMode} onChange={(event) => { setCareGoalsNotice(""); setCareGoalNotes(event.target.value); }} placeholder="For example: build a steadier walking routine this month." className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2 text-xs font-normal disabled:bg-[#F7FBF7]" /></label><button type="button" onClick={() => void saveCareGoals()} disabled={previewMode || careGoalsLoading || careGoalsSaving} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50">{previewMode ? "Preview only" : careGoalsSaving ? "Saving…" : "Save care focus"}</button></div>
          </section>
          <CompanionConversation key={`${activePet.id}-${initialScenario}`} pet={activePet} pets={pets} previewMode={previewMode} initialScenario={initialScenario} todayCheckIn={todayCheckIn} onDailySaved={() => { setTodayCheckIn("saved"); void getPetDailyLog(activePet.id, localDateString()).then(setTodayLog).catch(() => setTodayLog(null)); }} />

          {!previewMode && <section className="mt-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4" aria-labelledby="companion-local-offers-title"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-wide text-[#4E8060]">For {activePet.name}</p><h2 id="companion-local-offers-title" className="mt-1 text-sm font-bold text-[#315B42]">Local offers that match this pet</h2><p className="mt-1 text-[10px] leading-4 text-[#718174]">Matched by pet profile and area where available; medical history is never used.</p></div><Link to={`/account/offers?pet_id=${activePet.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">See all <ArrowRight className="size-3.5" aria-hidden="true" /></Link></div>{matchedOffers.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{matchedOffers.map((offer) => <CompanionOfferCard key={offer.id} offer={offer} petId={activePet.id} />)}</div> : <p className="mt-2 text-xs leading-5 text-[#718174]">{loadingOffers ? "Looking for local matches…" : "There are no offers matching this pet’s profile and area right now."}</p>}</section>}
        </>}
        {previewMode && arrivalPreviewOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setArrivalPreviewOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="arrival-preview-title" className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Sample booking update</p><h2 id="arrival-preview-title" className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">Your groomer is on the way</h2></div><button type="button" onClick={() => setArrivalPreviewOpen(false)} aria-label="Close booking update" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" aria-hidden="true" /></button></div><p className="mt-3 text-sm leading-6 text-[#66796A]">This preview shows how a booking status update can open from Pet Companion. No live order is attached to this sample.</p><div className="mt-4 rounded-xl bg-[#F7FBF7] p-3"><p className="text-xs font-semibold text-[#315B42]">Mochi · At Your Door Grooming</p><p className="mt-1 text-xs text-[#718174]">Status: On the way · sample only</p></div><div className="mt-5 flex justify-end"><button type="button" onClick={() => setArrivalPreviewOpen(false)} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Close</button></div></section></div>}
      </AccountContentContainer>
    </div>
  );
}
