import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, HeartPulse, PawPrint, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { Icon } from "@/components/common/Icon";
import { StoreVisitHistorySection } from "@/components/common/StoreVisitHistorySection";
import PetCareSharingSection from "@/pages/account/PetCareSharingSection";
import { buildImageUrl, deleteMedicalVisitDocument, downloadMedicalVisitDocument, getMedicalVisits, getPetCareSummary, getPetDailyHistory, type MedicalVisitOut, type PetCareSummaryOut, type PetDailyHistoryOut, type PetOut } from "@/lib/api";

function PetAvatar({ pet }: { pet: PetOut }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  return <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAF4EA] text-[#3F7652]">{photo ? <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" /> : <Icon name="pet" className="size-5" aria-hidden="true" />}</span>;
}

function dateString(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function statusLabel(status: string, normal: string, changed: string) {
  return status === "normal" || status === "good" ? normal : changed;
}

export default function CareReports() {
  const [searchParams] = useSearchParams();
  const { pets, isLoadingPets, fetchPets } = useAccountStore();
  const requestedPetId = Number(searchParams.get("pet_id")) || null;
  const endDateCandidate = searchParams.get("end_date");
  const requestedEndDate = isIsoDate(endDateCandidate) ? endDateCandidate : null;
  const [activePetId, setActivePetId] = useState<number | null>(requestedPetId);
  const [history, setHistory] = useState<PetDailyHistoryOut | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [medicalVisits, setMedicalVisits] = useState<MedicalVisitOut[]>([]);
  const [isLoadingMedical, setIsLoadingMedical] = useState(false);
  const [medicalError, setMedicalError] = useState("");
  const [deletingDocumentId, setDeletingDocumentId] = useState<number | null>(null);
  const [careSummary, setCareSummary] = useState<PetCareSummaryOut | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);

  useEffect(() => { void fetchPets(); }, [fetchPets]);
  useEffect(() => {
    if (requestedPetId && pets.some((pet) => pet.id === requestedPetId)) setActivePetId(requestedPetId);
  }, [requestedPetId, pets]);
  useEffect(() => {
    if (!activePetId && pets.length > 0) setActivePetId(requestedPetId && pets.some((pet) => pet.id === requestedPetId) ? requestedPetId : pets[0].id);
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) setActivePetId(pets[0]?.id ?? null);
  }, [pets, activePetId, requestedPetId]);
  useEffect(() => {
    if (!activePetId) { setHistory(null); return; }
    let active = true;
    const end = requestedEndDate ? new Date(`${requestedEndDate}T12:00:00`) : new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 13);
    setIsLoadingHistory(true);
    setHistoryError("");
    getPetDailyHistory({ petId: activePetId, startDate: dateString(start), endDate: dateString(end), pageSize: 30 })
      .then((result) => { if (active) setHistory(result); })
      .catch((error) => { if (active) setHistoryError(error instanceof Error ? error.message : "Could not load daily records."); })
      .finally(() => { if (active) setIsLoadingHistory(false); });
    return () => { active = false; };
  }, [activePetId, requestedEndDate]);

  useEffect(() => {
    if (!activePetId) { setCareSummary(null); return; }
    let active = true;
    setIsLoadingSummary(true);
    setSummaryError("");
    getPetCareSummary(activePetId, requestedEndDate)
      .then((result) => { if (active) setCareSummary(result); })
      .catch((error) => { if (active) setSummaryError(error instanceof Error ? error.message : "Could not load this Care Summary."); })
      .finally(() => { if (active) setIsLoadingSummary(false); });
    return () => { active = false; };
  }, [activePetId, requestedEndDate]);

  useEffect(() => {
    if (!activePetId) { setMedicalVisits([]); return; }
    let active = true;
    setIsLoadingMedical(true);
    setMedicalError("");
    getMedicalVisits(activePetId)
      .then((result) => { if (active) setMedicalVisits(result.items); })
      .catch((error) => { if (active) setMedicalError(error instanceof Error ? error.message : "Could not load medical visit records."); })
      .finally(() => { if (active) setIsLoadingMedical(false); });
    return () => { active = false; };
  }, [activePetId]);

  const petName = activePet?.name ?? "your pet";

  const deleteMedicalDocument = async (documentId: number, filename: string) => {
    if (!window.confirm(`Delete “${filename}” from this medical visit? The visit notes will stay in ${petName}’s history.`)) return;
    setDeletingDocumentId(documentId);
    setMedicalError("");
    try {
      await deleteMedicalVisitDocument(documentId);
      setMedicalVisits((current) => current.map((visit) => ({
        ...visit,
        documents: visit.documents.filter((document) => document.id !== documentId),
      })));
    } catch (error) {
      setMedicalError(error instanceof Error ? error.message : "Could not delete this document.");
    } finally {
      setDeletingDocumentId(null);
    }
  };

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <div className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><PawPrint className="size-4" aria-hidden="true" /> Pet-specific care records</p>
            <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Care History</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Daily check-ins and salon grooming reports are attached to the selected pet profile.</p>
          </div>
          <Link to="/account/companion" className="inline-flex items-center gap-2 self-start py-2 text-sm font-semibold text-[#3F7652] hover:text-[#315F42] sm:self-auto">Open Pet Companion <ArrowRight className="size-4" /></Link>
        </div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">Daily check-ins, medical visit notes and salon reports are stored against the selected pet. This Care Summary organizes the latest 14 days of saved records; it is not a veterinary diagnosis.</div>

        {pets.length > 0 && <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Choose a pet">{pets.map((pet) => { const selected = activePetId === pet.id; return <button key={pet.id} type="button" onClick={() => setActivePetId(pet.id)} aria-pressed={selected} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold ${selected ? "border-[#77A581] bg-[#EAF4EA] text-[#315B42]" : "border-[#E1E8E1] bg-white text-[#6D7D70] hover:border-[#77A581]"}`}><PetAvatar pet={pet} /><span>{pet.name}</span></button>; })}</div>}

        {!activePet && !isLoadingPets && <div className="mb-5 rounded-xl border border-dashed border-[#C8DCCB] bg-white p-4 text-sm text-[#66796A]">Add a pet profile to keep care history organized by animal.</div>}

        {activePet && <section className="mb-6 rounded-2xl border border-[#CFE0D0] bg-white p-5 shadow-sm" aria-labelledby="care-summary-title"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Two-week overview</p><h2 id="care-summary-title" className="font-comfortaa text-lg font-bold text-[#315B42]">{activePet.name}’s Care Summary</h2>{careSummary && <p className="mt-1 text-xs text-[#718174]">{new Date(`${careSummary.start_date}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric" })} – {new Date(`${careSummary.end_date}T12:00:00`).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })}</p>}</div><span className="rounded-full bg-[#EDF6ED] px-3 py-1.5 text-[11px] font-semibold text-[#58715D]">From saved records</span></div>{summaryError && <p role="alert" className="mt-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{summaryError}</p>}{isLoadingSummary ? <p className="mt-4 rounded-xl bg-[#F7FBF7] p-4 text-center text-sm text-[#718174]">Preparing the latest 14-day summary…</p> : careSummary ? <><p className="mt-4 whitespace-pre-line text-sm leading-6 text-[#526B57]">{careSummary.summary}</p><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"><SummaryCount label="Daily check-ins" value={careSummary.source_counts.daily_check_ins} /><SummaryCount label="Medical visits" value={careSummary.source_counts.medical_visits} /><SummaryCount label="Grooming reports" value={careSummary.source_counts.grooming_visits} /><SummaryCount label="Pet expenses" value={careSummary.source_counts.pet_spending_records} /></div></> : null}</section>}

        <section className="mb-7 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="daily-history-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><CalendarDays className="size-4" aria-hidden="true" /> Last 14 days</p><h2 id="daily-history-title" className="font-comfortaa text-lg font-bold text-[#315B42]">Daily check-ins for {petName}</h2></div><span className="rounded-full bg-[#EDF6ED] px-3 py-1.5 text-xs font-semibold text-[#58715D]">{history?.summary.log_count ?? 0} saved {history?.summary.log_count === 1 ? "day" : "days"}</span></div>
          {historyError && <p role="alert" className="mb-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{historyError}</p>}
          {isLoadingHistory ? <p className="rounded-xl bg-[#F7FBF7] p-6 text-center text-sm text-[#718174]">Loading saved check-ins…</p> : history?.items.length ? <div className="space-y-3">{history.items.map((log) => <article key={log.id} className="rounded-xl border border-[#E7EEE7] p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{new Date(`${log.log_date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric", year: "numeric" })}</h3><span className="text-xs text-[#718174]">{log.activity_minutes == null ? "Activity not timed" : `${log.activity_minutes} min activity`}{log.activity_distance_km != null ? ` · ${log.activity_distance_km} km` : ""}</span></div><div className="grid gap-2 sm:grid-cols-3"><p className="rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs text-[#58715D]">Appetite: <strong>{statusLabel(log.appetite_status, "Normal", "Changed")}</strong>{log.appetite_details ? ` · ${log.appetite_details}` : ""}</p><p className="rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs text-[#58715D]">Stool: <strong>{statusLabel(log.stool_status, "Normal", "Changed")}</strong>{log.stool_details ? ` · ${log.stool_details}` : ""}</p><p className="rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs text-[#58715D]">Mood: <strong>{statusLabel(log.mood_status, "Good", "Different")}</strong>{log.mood_details ? ` · ${log.mood_details}` : ""}</p></div>{(log.water_note || log.medication_note || log.notes) && <div className="mt-3 space-y-1 text-xs leading-5 text-[#66796A]">{log.water_note && <p><strong>Water:</strong> {log.water_note}</p>}{log.medication_note && <p><strong>Medication:</strong> {log.medication_note}</p>}{log.notes && <p className="whitespace-pre-wrap"><strong>Notes:</strong> {log.notes}</p>}</div>}</article>)}</div> : <div className="rounded-xl bg-[#F7FBF7] p-6 text-center"><HeartPulse className="mx-auto size-6 text-[#6B9573]" aria-hidden="true" /><p className="mt-2 text-sm font-semibold text-[#526B57]">No check-ins saved for these dates.</p><p className="mt-1 text-xs text-[#718174]">Daily notes you save in Pet Companion will appear here.</p><Link to="/account/companion" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#3F7652]">Record a check-in <ArrowRight className="size-4" /></Link></div>}
        </section>

        {activePet && <div id="grooming-history"><StoreVisitHistorySection key={activePet.id} petId={activePet.id} petName={activePet.name || "your pet"} /></div>}

        {activePet && <PetCareSharingSection key={activePet.id} petId={activePet.id} petName={activePet.name} />}

        <section id="medical-visits" className="mt-7 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="medical-visits-title">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><HeartPulse className="size-4" aria-hidden="true" /> {activePet?.name ?? "Pet-specific"} care record</p><h2 id="medical-visits-title" className="font-comfortaa text-base font-bold text-[#315B42]">Medical visit history</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Each appointment will have its own dated summary with the clinic, your observations, the clinic’s findings, treatment instructions, documents, and optional cost.</p></div><span className="rounded-full bg-[#F1F8F1] px-3 py-1.5 text-[11px] font-bold text-[#58715D]">{medicalVisits.length} saved</span></div>
          {medicalError && <p role="alert" className="mt-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{medicalError}</p>}
          {isLoadingMedical ? <p className="mt-4 rounded-xl bg-[#F7FBF7] p-5 text-center text-sm text-[#718174]">Loading medical visits…</p> : medicalVisits.length ? <div className="mt-4 space-y-3">{medicalVisits.map((visit) => <article key={visit.id} className="rounded-xl border border-[#E7EEE7] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{new Date(`${visit.visit_date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric", year: "numeric" })} · {visit.reason}</h3><p className="mt-1 text-xs text-[#718174]">{visit.clinic_name || "Clinic not recorded"}{visit.cost_amount ? ` · $${visit.cost_amount} CAD` : ""}</p></div><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-semibold text-[#58715D]">Owner summary</span></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#526B57]">{visit.summary}</p>{visit.documents.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{visit.documents.map((document) => <li key={document.id} className="flex items-center gap-1 rounded-lg border border-[#CFE0D0] px-2 py-1"><button type="button" onClick={() => void downloadMedicalVisitDocument(document.id, document.filename)} className="px-1 py-1 text-xs font-semibold text-[#3F7652]">Download · {document.filename}</button><button type="button" disabled={deletingDocumentId === document.id} onClick={() => void deleteMedicalDocument(document.id, document.filename)} aria-label={`Delete ${document.filename}`} title="Delete this uploaded file" className="rounded-md p-1.5 text-[#8B5D50] hover:bg-[#FFF5F1] disabled:opacity-50"><Trash2 className="size-3.5" aria-hidden="true" /></button></li>)}</ul>}</article>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-[#D8E8D9] bg-[#F9FCF9] p-4"><p className="text-sm font-semibold text-[#526B57]">No medical visit reports saved for {activePet?.name ?? "this pet"} yet.</p><p className="mt-1 text-xs leading-5 text-[#718174]">A saved visit appears here and can later be included in a two-week Care Summary.</p><Link to="/account/companion?scenario=medical" className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#3F7652]">Start a medical visit record <ArrowRight className="size-4" aria-hidden="true" /></Link></div>}
        </section>
      </AccountContentContainer>
    </div>
  );
}

function SummaryCount({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg bg-[#F7FBF7] px-3 py-2"><p className="text-[10px] font-semibold text-[#718174]">{label}</p><p className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">{value}</p></div>;
}
