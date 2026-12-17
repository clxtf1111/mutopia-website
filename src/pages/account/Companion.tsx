import { useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ArrowRight, Camera, Check, ChevronRight, ClipboardList, FileHeart, HeartPulse, Mic, MicOff, PawPrint, Receipt, Scissors, Sparkles, Stethoscope, Store } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { Icon } from "@/components/common/Icon";
import { buildImageUrl, createPetSpend, getPetDailyLog, savePetDailyLog, uploadPetSpendReceipt, type PetDailyLogOut, type PetOut, type PetSpendingCategory } from "@/lib/api";

type Scenario = "medical" | "grooming" | "daily" | "spending";
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};
type DailyKey = "appetite" | "stool" | "mood" | "activity";
type MedicalDraft = { reason: string; symptoms: string; findings: string; medication: string; followUp: string };

const scenarios: { id: Scenario; title: string; detail: string; icon: typeof Stethoscope }[] = [
  { id: "daily", title: "Daily check-in", detail: "A quick note about appetite, stool, mood, and activity.", icon: HeartPulse },
  { id: "spending", title: "Pet spending", detail: "Keep receipts and household pet costs together.", icon: Receipt },
  { id: "grooming", title: "Grooming", detail: "Book At Your Door Grooming or share a salon handoff code.", icon: Scissors },
  { id: "medical", title: "Medical visit", detail: "Record a clinic visit, diagnosis, tests, or medication.", icon: Stethoscope },
];

const dailyQuestions: {
  key: DailyKey;
  title: string;
  question: string;
  options: string[];
  detailWhen: string;
  detailLabel: string;
  detailPrompt: string;
}[] = [
  { key: "appetite", title: "Appetite", question: "Eating as usual?", options: ["Normal", "Changed"], detailWhen: "Changed", detailLabel: "What changed about eating or drinking?", detailPrompt: "For example: ate less, skipped a meal, or drank more water…" },
  { key: "stool", title: "Stool", question: "Any change today?", options: ["Normal", "Changed"], detailWhen: "Changed", detailLabel: "What was different about the stool?", detailPrompt: "For example: softer, harder, different colour, or a different number of times…" },
  { key: "mood", title: "Mood", question: "How was their mood?", options: ["Good", "Different"], detailWhen: "Different", detailLabel: "What felt different about their mood?", detailPrompt: "For example: more anxious, quieter, restless, or less playful…" },
  { key: "activity", title: "Activity", question: "How did they move today?", options: ["Walked / played", "Less active"], detailWhen: "Less active", detailLabel: "What did you notice about their activity?", detailPrompt: "For example: shorter walk, slower pace, or skipped play…" },
];

const expenseCategoryToApi: Record<string, PetSpendingCategory> = {
  "Food & treats": "food",
  Medical: "medical",
  Grooming: "grooming",
  Supplies: "supplies",
  "Daycare & training": "daycare_training",
  "Travel & activities": "other",
  Other: "other",
};

function localDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function activityFromNotes(notes: string) {
  const match = notes.match(/^Movement today: (Walked \/ played|Less active)$/m);
  return match?.[1] ?? "";
}

function notesWithoutActivity(notes: string) {
  return notes.replace(/^Movement today: (?:Walked \/ played|Less active)\n?/m, "").trim();
}

const medicalPrompts: { key: keyof MedicalDraft; label: string; prompt: string; rows?: number }[] = [
  { key: "reason", label: "Why did you visit?", prompt: "What brought you to the clinic?", rows: 2 },
  { key: "symptoms", label: "What did you notice?", prompt: "What signs or changes did you see before the visit?", rows: 2 },
  { key: "findings", label: "What did the clinic say?", prompt: "Add a diagnosis, test result, or what the vet explained.", rows: 3 },
  { key: "medication", label: "Medication or treatment", prompt: "Add a medicine, treatment, or care instruction.", rows: 2 },
  { key: "followUp", label: "Follow-up", prompt: "Any follow-up date or instruction to remember?", rows: 2 },
];

function PetAvatar({ pet }: { pet: PetOut }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EAF4EA] text-[#3F7652]">
      {photo ? <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" /> : <Icon name="pet" className="size-5" aria-hidden="true" />}
    </span>
  );
}

function VoiceTextarea({
  id, label, value, onChange, placeholder, rows = 3, onMicClick, listening,
}: {
  id: string; label: string; value: string; onChange: (value: string) => void; placeholder: string; rows?: number;
  onMicClick: () => void; listening: boolean;
}) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block text-sm font-semibold text-[#385A42]">{label}</span>
      <span className="flex items-end gap-2 rounded-xl border border-[#D8E8D9] bg-white p-2 focus-within:border-[#77A581] focus-within:ring-2 focus-within:ring-[#77A581]/15">
        <textarea id={id} value={value} onChange={(event) => onChange(event.target.value)} rows={rows} placeholder={placeholder} className="min-h-12 flex-1 resize-y border-0 bg-transparent px-2 py-2 text-sm leading-5 text-[#3D5142] outline-none placeholder:text-[#94A295]" />
        <button type="button" onClick={onMicClick} aria-label={listening ? `Stop voice input for ${label}` : `Speak ${label}`} aria-pressed={listening} className={`mb-0.5 flex size-10 shrink-0 items-center justify-center rounded-full transition-colors ${listening ? "bg-[#DCEEDD] text-[#315B42]" : "bg-[#F2F8F2] text-[#3F7652] hover:bg-[#E5F1E6]"}`}>
          {listening ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
        </button>
      </span>
    </label>
  );
}

export default function Companion() {
  const navigate = useNavigate();
  const { pets, isLoadingPets, fetchPets } = useAccountStore();
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const [hasCheckedPets, setHasCheckedPets] = useState(false);
  const [dailyDate, setDailyDate] = useState(localDateString);
  const [scenario, setScenario] = useState<Scenario>("daily");
  const [dailyValues, setDailyValues] = useState<Record<DailyKey, string>>({ appetite: "", stool: "", mood: "", activity: "" });
  const [dailyDetails, setDailyDetails] = useState<Record<DailyKey, string>>({ appetite: "", stool: "", mood: "", activity: "" });
  const [dailyNote, setDailyNote] = useState("");
  const [dailyWaterNote, setDailyWaterNote] = useState("");
  const [dailyMedicationNote, setDailyMedicationNote] = useState("");
  const [activityMinutes, setActivityMinutes] = useState("");
  const [activityDistance, setActivityDistance] = useState("");
  const [dailySaved, setDailySaved] = useState(false);
  const [dailyError, setDailyError] = useState("");
  const [isLoadingDaily, setIsLoadingDaily] = useState(false);
  const [isSavingDaily, setIsSavingDaily] = useState(false);
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(localDateString);
  const [expenseCategory, setExpenseCategory] = useState("Supplies");
  const [expensePetId, setExpensePetId] = useState("");
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [expenseError, setExpenseError] = useState("");
  const [expenseSaved, setExpenseSaved] = useState(false);
  const [isSavingExpense, setIsSavingExpense] = useState(false);
  const [medical, setMedical] = useState<MedicalDraft>({ reason: "", symptoms: "", findings: "", medication: "", followUp: "" });
  const [medicalFiles, setMedicalFiles] = useState<File[]>([]);
  const [medicalReportReady, setMedicalReportReady] = useState(false);
  const [speechField, setSpeechField] = useState<string | null>(null);
  const [speechNotice, setSpeechNotice] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const medicalFileRef = useRef<HTMLInputElement>(null);
  const expenseFileRef = useRef<HTMLInputElement>(null);
  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);

  useEffect(() => {
    let isActive = true;
    void fetchPets().finally(() => { if (isActive) setHasCheckedPets(true); });
    return () => { isActive = false; };
  }, [fetchPets]);

  useEffect(() => {
    if (!activePetId && pets.length > 0) setActivePetId(pets[0].id);
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) setActivePetId(pets[0]?.id ?? null);
  }, [pets, activePetId]);

  useEffect(() => {
    if (!activePetId) return;
    let isActive = true;
    setIsLoadingDaily(true);
    setDailyError("");
    setDailySaved(false);
    getPetDailyLog(activePetId, dailyDate)
      .then((log: PetDailyLogOut | null) => {
        if (!isActive) return;
        setDailyValues({
          appetite: log?.appetite_status === "changed" ? "Changed" : log ? "Normal" : "",
          stool: log?.stool_status === "changed" ? "Changed" : log ? "Normal" : "",
          mood: log?.mood_status === "different" ? "Different" : log ? "Good" : "",
          activity: log ? activityFromNotes(log.notes) : "",
        });
        setDailyDetails({
          appetite: log?.appetite_details ?? "",
          stool: log?.stool_details ?? "",
          mood: log?.mood_details ?? "",
          activity: "",
        });
        setDailyNote(log ? notesWithoutActivity(log.notes) : "");
        setDailyWaterNote(log?.water_note ?? "");
        setDailyMedicationNote(log?.medication_note ?? "");
        setActivityMinutes(log?.activity_minutes == null ? "" : String(log.activity_minutes));
        setActivityDistance(log?.activity_distance_km == null ? "" : String(log.activity_distance_km));
        setDailySaved(Boolean(log));
      })
      .catch((error) => {
        if (isActive) setDailyError(error instanceof Error ? error.message : "Could not load the check-in for this date.");
      })
      .finally(() => { if (isActive) setIsLoadingDaily(false); });
    return () => { isActive = false; };
  }, [activePetId, dailyDate]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const startVoiceInput = (field: string, value: string, setValue: Dispatch<SetStateAction<string>>) => {
    if (speechField === field) {
      recognitionRef.current?.stop();
      return;
    }
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechNotice("Voice typing is not available in this browser. You can still type or use your device’s built-in dictation.");
      return;
    }
    recognitionRef.current?.stop();
    const recognition = new SpeechRecognition();
    recognition.lang = "en-CA";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript ?? "").join(" ").trim();
      if (transcript) setValue(value ? `${value.trimEnd()} ${transcript}` : transcript);
    };
    recognition.onerror = () => { setSpeechField(null); setSpeechNotice("Microphone access was not available. Check your browser’s microphone permission and try again."); };
    recognition.onend = () => setSpeechField((current) => current === field ? null : current);
    recognitionRef.current = recognition;
    setSpeechNotice("Listening… speak naturally, then tap the microphone again to stop.");
    setSpeechField(field);
    recognition.start();
  };

  const updateMedical = (key: keyof MedicalDraft, value: string) => setMedical((current) => ({ ...current, [key]: value }));
  const handleMedicalFileChange = (event: ChangeEvent<HTMLInputElement>) => setMedicalFiles(Array.from(event.target.files ?? []));
  const submitDaily = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activePetId) {
      setDailyError("Choose a pet before saving this check-in.");
      return;
    }
    if (dailyDate > localDateString()) {
      setDailyError("Choose today or an earlier date for this check-in.");
      return;
    }
    if (dailyQuestions.some((question) => !dailyValues[question.key])) {
      setDailyError("Choose an answer for appetite, stool, mood, and activity.");
      return;
    }
    const missingDetails = dailyQuestions.find((question) => dailyValues[question.key] === question.detailWhen && !dailyDetails[question.key].trim());
    if (missingDetails) {
      setDailyError(`Add a detail for ${missingDetails.title.toLowerCase()} so you can remember what changed.`);
      return;
    }
    const minutes = activityMinutes.trim() ? Number(activityMinutes) : null;
    const distance = activityDistance.trim() ? Number(activityDistance) : null;
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440)) {
      setDailyError("Activity minutes must be a whole number from 0 to 1440.");
      return;
    }
    if (distance !== null && (!Number.isFinite(distance) || distance < 0)) {
      setDailyError("Enter a valid non-negative activity distance.");
      return;
    }
    setDailyError("");
    setIsSavingDaily(true);
    try {
      const notes = [
        `Movement today: ${dailyValues.activity}`,
        dailyDetails.activity.trim() ? `Activity note: ${dailyDetails.activity.trim()}` : "",
        dailyNote.trim(),
      ].filter(Boolean).join("\n");
      await savePetDailyLog(activePetId, {
        log_date: dailyDate,
        appetite_status: dailyValues.appetite === "Changed" ? "changed" : "normal",
        appetite_details: dailyDetails.appetite.trim(),
        mood_status: dailyValues.mood === "Different" ? "different" : "good",
        mood_details: dailyDetails.mood.trim(),
        stool_status: dailyValues.stool === "Changed" ? "changed" : "normal",
        stool_details: dailyDetails.stool.trim(),
        activity_minutes: minutes,
        activity_distance_km: distance,
        water_note: dailyWaterNote.trim(),
        medication_note: dailyMedicationNote.trim(),
        notes,
      });
      setDailySaved(true);
    } catch (error) {
      setDailyError(error instanceof Error ? error.message : "Could not save the check-in for this date.");
    } finally {
      setIsSavingDaily(false);
    }
  };
  const submitMedical = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMedicalReportReady(true);
  };

  const setDailyValue = (key: DailyKey, value: string) => {
    setDailyValues((current) => ({ ...current, [key]: value }));
    setDailySaved(false);
    setDailyError("");
  };

  const setDailyDetail = (key: DailyKey, value: string) => {
    setDailyDetails((current) => ({ ...current, [key]: value }));
    setDailySaved(false);
    setDailyError("");
  };

  const submitExpenseDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(expenseAmount);
    if (!expenseDescription.trim() && !expenseFile) {
      setExpenseError("Describe the purchase or attach a receipt photo.");
      return;
    }
    if (!expenseAmount) {
      setExpenseError("Enter the amount. Receipt amounts are not read automatically yet.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpenseError("Enter a valid amount.");
      return;
    }
    setExpenseError("");
    setIsSavingExpense(true);
    try {
      const saved = await createPetSpend({
        spend_date: expenseDate,
        category: expenseCategoryToApi[expenseCategory] ?? "other",
        amount,
        pet_id: expensePetId ? Number(expensePetId) : null,
        description: expenseDescription.trim() || "Receipt attached",
      });
      if (expenseFile) {
        try {
          await uploadPetSpendReceipt(saved.id, expenseFile);
        } catch (error) {
          setExpenseSaved(true);
          setExpenseError(error instanceof Error ? `Record saved, but the receipt could not be uploaded: ${error.message}` : "Record saved, but the receipt could not be uploaded.");
          return;
        }
      }
      setExpenseSaved(true);
      setExpenseDescription("");
      setExpenseAmount("");
      setExpensePetId("");
      setExpenseFile(null);
      if (expenseFileRef.current) expenseFileRef.current.value = "";
    } catch (error) {
      setExpenseError(error instanceof Error ? error.message : "Could not save this expense.");
    } finally {
      setIsSavingExpense(false);
    }
  };

  const updateExpenseField = (update: () => void) => {
    update();
    setExpenseSaved(false);
    setExpenseError("");
  };

  return (
    <div className="pet-care-theme flex min-h-full w-full flex-col">
      <AccountContentContainer className="flex-1 px-5 pb-8 sm:px-6 sm:pb-10">
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><Sparkles className="size-4" aria-hidden="true" /> Your pet’s care space</p>
            <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Pet Companion</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Choose what happened. I’ll guide you through a few simple questions and keep each record in the right place.</p>
          </div>
          <Link to="/account/pets" className="inline-flex items-center gap-2 self-start rounded-lg px-1 py-2 text-sm font-semibold text-[#3F7652] hover:text-[#315F42] sm:self-auto">Pet records <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>

        <div className="mb-5 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] px-4 py-3 text-sm leading-6 text-[#58715D]">
          Daily check-ins are saved on the selected pet’s record by date and appear in <Link to="/account/reports" className="font-bold underline">Care History</Link>. Spending can be saved for the household or linked to one pet. Salon grooming reports also appear in Care History; medical visit saving is still in preview.
        </div>

        {pets.length > 0 && (
          <div className="mb-5 flex gap-2 overflow-x-auto pb-1" aria-label="Choose a pet">
            {pets.map((pet) => {
              const selected = activePetId === pet.id;
              return <button key={pet.id} type="button" onClick={() => setActivePetId(pet.id)} aria-pressed={selected} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition-colors ${selected ? "border-[#77A581] bg-[#EAF4EA] text-[#315B42]" : "border-[#E1E8E1] bg-white text-[#6D7D70] hover:border-[#77A581]"}`}><PetAvatar pet={pet} /><span>{pet.name}</span></button>;
            })}
          </div>
        )}

        {!activePet && !isLoadingPets && hasCheckedPets ? (
          <section className="rounded-2xl border border-[#D8E8D9] bg-white px-6 py-12 text-center shadow-sm">
            <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-[#EAF4EA] text-[#3F7652]"><Icon name="pet" className="size-7" aria-hidden="true" /></span>
            <h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Add a pet to get started</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#66796A]">Medical, grooming, and daily care records are organized around each pet.</p>
            <button type="button" onClick={() => navigate("/account/pets/new")} className="mt-5 rounded-lg bg-[#3F7652] px-5 py-3 text-sm font-bold text-white hover:bg-[#315F42]">Add a pet</button>
          </section>
        ) : (
          <>
            <section aria-label="Choose a care scenario" className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {scenarios.map(({ id, title, detail, icon: ScenarioIcon }) => {
                const selected = scenario === id;
                return (
                  <button key={id} type="button" onClick={() => setScenario(id)} aria-pressed={selected} className={`flex min-h-[114px] items-start gap-3 rounded-2xl border p-4 text-left shadow-sm transition-colors ${selected ? "border-[#77A581] bg-[#F1F8F1] ring-2 ring-[#77A581]/15" : "border-[#D8E8D9] bg-white hover:border-[#A9C8AD] hover:bg-[#FBFDFB]"}`}>
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-[#DCEEDD] text-[#315B42]" : "bg-[#F2F8F2] text-[#4E8060]"}`}><ScenarioIcon className="size-5" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1"><span className="block font-comfortaa text-sm font-bold text-[#315B42]">{title}</span><span className="mt-1.5 block text-xs leading-5 text-[#66796A]">{detail}</span></span>
                    <ChevronRight className={`mt-1 size-4 shrink-0 ${selected ? "text-[#3F7652]" : "text-[#A4B3A5]"}`} aria-hidden="true" />
                  </button>
                );
              })}
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#D8E8D9] bg-white shadow-sm">
              <div className="flex items-center gap-3 border-b border-[#E8F0E8] px-4 py-4 sm:px-6">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#3F7652]"><Sparkles className="size-5" aria-hidden="true" /></span>
                <div className="min-w-0"><h2 className="font-comfortaa text-sm font-bold text-[#315B42]">{activePet ? `Let’s talk about ${activePet.name}` : "Pet Companion"}</h2><p className="mt-1 text-xs text-[#66796A]">{isLoadingPets ? "Loading pet records…" : "A guided check-in, with voice or text"}</p></div>
                <span className="ml-auto shrink-0 rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">{activePet?.name ?? "Pet"}</span>
              </div>

              <div className="bg-[#FBFDFB] px-4 py-5 sm:px-6 sm:py-6">
                {speechNotice && <p role="status" className="mb-4 rounded-lg bg-[#EEF6EE] px-3 py-2 text-xs leading-5 text-[#4F7156]">{speechNotice}</p>}

                {scenario === "daily" && (
                  <div>
                    <div className="mb-5 flex items-start gap-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E7F1E7] text-[#3F7652]"><Sparkles className="size-4" aria-hidden="true" /></span>
                      <div className="max-w-2xl rounded-2xl rounded-tl-sm border border-[#E3ECE3] bg-white px-4 py-3 text-sm leading-6 text-[#4E6251]">How has {activePet?.name ?? "your pet"} been today? Tap a quick answer for each item, add a note if something needs attention, or tell me by voice.</div>
                    </div>
                    <label className="mb-4 block max-w-xs text-xs font-semibold text-[#58715D]">Date of this check-in<input type="date" max={localDateString()} value={dailyDate} onChange={(event) => { setDailyDate(event.target.value || localDateString()); setDailySaved(false); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
                    {isLoadingDaily && <p role="status" className="mb-3 text-xs text-[#718174]">Loading the saved check-in for this date…</p>}
                    <form onSubmit={submitDaily}>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {dailyQuestions.map(({ key, title, question, options, detailWhen, detailLabel, detailPrompt }) => (
                          <div key={key} className="rounded-xl border border-[#E3ECE3] bg-white p-4">
                            <div className="mb-3 flex items-center gap-2"><Check className="size-4 text-[#5F8A67]" aria-hidden="true" /><div><h3 className="text-sm font-bold text-[#385A42]">{title}</h3><p className="text-xs text-[#7B897D]">{question}</p></div></div>
                            <div className="flex flex-wrap gap-2">{options.map((option) => <button key={option} type="button" onClick={() => setDailyValue(key, option)} aria-pressed={dailyValues[key] === option} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${dailyValues[key] === option ? "border-[#77A581] bg-[#EAF4EA] text-[#315B42]" : "border-[#DFE8DF] bg-white text-[#687A6B] hover:border-[#A9C8AD]"}`}>{option}</button>)}</div>
                            {dailyValues[key] === detailWhen && <div className="mt-3"><VoiceTextarea id={`daily-detail-${key}`} label={detailLabel} value={dailyDetails[key]} onChange={(value) => setDailyDetail(key, value)} placeholder={detailPrompt} rows={2} onMicClick={() => startVoiceInput(`daily-detail-${key}`, dailyDetails[key], (value) => setDailyDetails((current) => ({ ...current, [key]: value })))} listening={speechField === `daily-detail-${key}`} /></div>}
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <label className="text-xs font-semibold text-[#58715D]">Activity minutes (optional)<input type="number" min="0" max="1440" step="1" value={activityMinutes} onChange={(event) => { setActivityMinutes(event.target.value); setDailySaved(false); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" placeholder="e.g. 45" /></label>
                        <label className="text-xs font-semibold text-[#58715D]">Distance in km (optional)<input type="number" min="0" step="0.1" value={activityDistance} onChange={(event) => { setActivityDistance(event.target.value); setDailySaved(false); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" placeholder="e.g. 2.5" /></label>
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <VoiceTextarea id="daily-water" label="Water or drinking notes (optional)" value={dailyWaterNote} onChange={(value) => { setDailyWaterNote(value); setDailySaved(false); }} placeholder="Anything notable about drinking today?" rows={2} onMicClick={() => startVoiceInput("daily-water", dailyWaterNote, setDailyWaterNote)} listening={speechField === "daily-water"} />
                        <VoiceTextarea id="daily-medication" label="Medication notes (optional)" value={dailyMedicationNote} onChange={(value) => { setDailyMedicationNote(value); setDailySaved(false); }} placeholder="Medicine given or anything to remember…" rows={2} onMicClick={() => startVoiceInput("daily-medication", dailyMedicationNote, setDailyMedicationNote)} listening={speechField === "daily-medication"} />
                      </div>
                      <div className="mt-4"><VoiceTextarea id="daily-note" label="Anything else beyond the answers above? (optional)" value={dailyNote} onChange={(value) => { setDailyNote(value); setDailySaved(false); }} placeholder="Add another observation that wasn’t covered above…" rows={2} onMicClick={() => startVoiceInput("daily-note", dailyNote, setDailyNote)} listening={speechField === "daily-note"} /></div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">{dailyError && <p role="alert" className="w-full rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{dailyError}</p>}<button type="submit" disabled={isSavingDaily || isLoadingDaily} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42] disabled:cursor-wait disabled:opacity-60">{isSavingDaily ? "Saving…" : "Save daily check-in"} {!isSavingDaily && <ArrowRight className="size-4" aria-hidden="true" />}</button>{dailySaved && <span role="status" className="text-sm font-semibold text-[#416B4A]">{dailyDate === localDateString() ? "Today’s check-in saved." : `Check-in saved for ${dailyDate}.`}</span>}<Link to="/account/reports" className="ml-auto text-sm font-semibold text-[#3F7652] hover:text-[#315F42]">View Care History</Link></div>
                    </form>
                  </div>
                )}

                {scenario === "medical" && (
                  <div>
                    <div className="mb-5 flex items-start gap-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E7F1E7] text-[#3F7652]"><Stethoscope className="size-4" aria-hidden="true" /></span><div className="max-w-2xl rounded-2xl rounded-tl-sm border border-[#E3ECE3] bg-white px-4 py-3 text-sm leading-6 text-[#4E6251]">Did {activePet?.name ?? "your pet"} visit a clinic? Tell me what happened, then add a photo or PDF of the diagnosis, lab results, prescription, or invoice. I’ll organize this visit into its own medical summary.</div></div>
                    <form onSubmit={submitMedical} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">{medicalPrompts.map(({ key, label, prompt, rows }) => <VoiceTextarea key={key} id={`medical-${key}`} label={label} value={medical[key]} onChange={(value) => updateMedical(key, value)} placeholder={prompt} rows={rows} onMicClick={() => startVoiceInput(`medical-${key}`, medical[key], (value) => setMedical((current) => ({ ...current, [key]: value })))} listening={speechField === `medical-${key}`} />)}</div>
                      <input ref={medicalFileRef} type="file" accept="image/*,.pdf,application/pdf" multiple capture="environment" className="sr-only" onChange={handleMedicalFileChange} aria-label="Attach clinic documents" />
                      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#BBD3BE] bg-white p-4"><button type="button" onClick={() => medicalFileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-2 text-sm font-semibold text-[#3F7652] hover:bg-[#EEF6EE]"><Camera className="size-4" aria-hidden="true" /> Add clinic documents</button><span className="text-xs leading-5 text-[#718174]">Photos or PDFs: visit notes, tests, prescriptions, or receipts.</span>{medicalFiles.length > 0 && <span className="w-full text-xs font-semibold text-[#416B4A]">{medicalFiles.map((file) => file.name).join(" · ")} · preview only</span>}</div>
                      <div className="flex flex-wrap items-center gap-3"><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Prepare medical visit report <ArrowRight className="size-4" aria-hidden="true" /></button><span className="text-xs text-[#7B897D]">You can add or correct details before it is saved.</span></div>
                    </form>
                    {medicalReportReady && <article className="mt-5 rounded-2xl border border-[#CFE0D0] bg-white p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><FileHeart className="size-4" aria-hidden="true" /> Medical visit summary · Preview</p><h3 className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">{medical.reason || `${activePet?.name ?? "Pet"} · Clinic visit`}</h3></div><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">Not saved</span></div><p className="mt-3 text-sm leading-6 text-[#66796A]">{medical.findings || medical.symptoms || "Your visit notes and clinic documents will be organized here."}</p>{medical.medication && <p className="mt-2 text-sm text-[#526B57]"><strong>Medication or treatment:</strong> {medical.medication}</p>}{medical.followUp && <p className="mt-2 text-sm text-[#526B57]"><strong>Follow-up:</strong> {medical.followUp}</p>}<div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8F0E8] pt-3"><p className="text-xs leading-5 text-[#718174]">This individual visit report will sit in {activePet?.name ?? "your pet"}’s Care History and feed into the next two-week Care Summary.</p><Link to="/account/reports?tab=medical" className="inline-flex items-center gap-1 text-sm font-bold text-[#3F7652]">Open medical history <ArrowRight className="size-4" aria-hidden="true" /></Link></div></article>}
                  </div>
                )}

                {scenario === "grooming" && (
                  <div>
                    <div className="mb-5 flex items-start gap-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E7F1E7] text-[#3F7652]"><Scissors className="size-4" aria-hidden="true" /></span><div className="max-w-2xl rounded-2xl rounded-tl-sm border border-[#E3ECE3] bg-white px-4 py-3 text-sm leading-6 text-[#4E6251]">What kind of grooming do you need right now? Choose a service, or open the salon handoff code if you’re already at a partner location.</div></div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <article className="rounded-2xl border border-[#E3ECE3] bg-white p-5"><span className="flex size-10 items-center justify-center rounded-xl bg-[#F2F8F2] text-[#4E8060]"><PawPrint className="size-5" aria-hidden="true" /></span><h3 className="mt-3 font-comfortaa text-base font-bold text-[#315B42]">At Your Door Grooming</h3><p className="mt-2 text-sm leading-6 text-[#66796A]">Book an in-home visit or a groomer with a mobile setup who comes to you. This is the existing online booking flow.</p><button type="button" onClick={() => navigate("/booking")} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Find At Your Door Grooming <ArrowRight className="size-4" aria-hidden="true" /></button></article>
                      <article className="rounded-2xl border border-[#E3ECE3] bg-white p-5"><span className="flex size-10 items-center justify-center rounded-xl bg-[#F2F8F2] text-[#4E8060]"><Store className="size-5" aria-hidden="true" /></span><h3 className="mt-3 font-comfortaa text-base font-bold text-[#315B42]">I’m at a salon</h3><p className="mt-2 text-sm leading-6 text-[#66796A]">Show the salon your pet’s code so they can complete the grooming check and prepare a visit summary.</p><button type="button" onClick={() => navigate("/grooming/store-qr")} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#BBD3BE] bg-[#F7FBF7] px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#EEF6EE]">Open salon QR code <ArrowRight className="size-4" aria-hidden="true" /></button><Link to="/account/reports?tab=grooming" className="mt-3 block text-sm font-semibold text-[#3F7652]">See past grooming summaries</Link></article>
                    </div>
                    <p className="mt-4 text-xs leading-5 text-[#7B897D]">A completed salon visit creates a separate grooming summary in Care History; it can also be included in the two-week Care Summary.</p>
                  </div>
                )}

                {scenario === "spending" && (
                  <div>
                    <div className="mb-5 flex items-start gap-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E7F1E7] text-[#3F7652]"><Receipt className="size-4" aria-hidden="true" /></span><div><h3 className="font-comfortaa text-base font-bold text-[#315B42]">What did you spend on your pet?</h3><p className="mt-1 max-w-2xl text-sm leading-6 text-[#66796A]">Take a photo of a receipt or online order, or tell me what you bought. You can add the date, category, amount, and an optional pet here without leaving Companion.</p></div></div>
                    <form onSubmit={submitExpenseDraft} className="space-y-4 rounded-xl border border-[#E3ECE3] bg-white p-4 sm:p-5">
                      <div className="rounded-xl border border-dashed border-[#BBD3BE] bg-[#F7FBF7] p-4">
                        <p className="text-sm font-bold text-[#315B42]">Start with a receipt or order screenshot</p>
                        <p className="mt-1 text-xs leading-5 text-[#66796A]">Take a photo here, or skip it and describe the purchase below. Check the amount and date yourself before saving; receipt details are not extracted automatically yet.</p>
                        <input ref={expenseFileRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only" onChange={(event) => updateExpenseField(() => setExpenseFile(event.target.files?.[0] ?? null))} aria-label="Take or upload a receipt or online order screenshot" />
                        <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" onClick={() => expenseFileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2.5 text-sm font-semibold text-[#3F7652] hover:bg-[#EEF6EE]"><Camera className="size-4" aria-hidden="true" /> {expenseFile ? "Change receipt photo" : "Take or upload a receipt"}</button>{expenseFile && <span className="text-xs font-semibold text-[#416B4A]">{expenseFile.name}</span>}</div>
                      </div>
                      <VoiceTextarea id="expense-description" label="What did you buy or pay for?" value={expenseDescription} onChange={(value) => updateExpenseField(() => setExpenseDescription(value))} placeholder="For example: food and treats from the pet shop…" rows={2} onMicClick={() => startVoiceInput("expense-description", expenseDescription, setExpenseDescription)} listening={speechField === "expense-description"} />
                      <p className="-mt-2 text-xs leading-5 text-[#718174]">Add a short description if you skipped the receipt, or to help identify it later.</p>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-xs font-semibold text-[#58715D]">Amount<input type="number" min="0.01" step="0.01" value={expenseAmount} onChange={(event) => updateExpenseField(() => setExpenseAmount(event.target.value))} placeholder="$0.00" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
                        <label className="text-xs font-semibold text-[#58715D]">Date<input type="date" value={expenseDate} onChange={(event) => updateExpenseField(() => setExpenseDate(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
                        <label className="text-xs font-semibold text-[#58715D]">Category<select value={expenseCategory} onChange={(event) => updateExpenseField(() => setExpenseCategory(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option>Food & treats</option><option>Medical</option><option>Grooming</option><option>Supplies</option><option>Daycare & training</option><option>Travel & activities</option><option>Other</option></select></label>
                        <label className="text-xs font-semibold text-[#58715D]">Pet (optional)<select value={expensePetId} onChange={(event) => updateExpenseField(() => setExpensePetId(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option value="">Household / more than one pet</option>{pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label>
                      </div>
                      {expenseError && <p role="alert" className="rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{expenseError}</p>}
                      <div className="flex flex-wrap items-center gap-3"><button type="submit" disabled={isSavingExpense} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42] disabled:cursor-wait disabled:opacity-60">{isSavingExpense ? "Saving…" : "Save spending record"} {!isSavingExpense && <ArrowRight className="size-4" aria-hidden="true" />}</button>{expenseSaved && <span role="status" className="text-sm font-semibold text-[#416B4A]">Saved to your account.</span>}<Link to="/account/expenses" className="ml-auto text-sm font-semibold text-[#3F7652] hover:text-[#315F42]">View monthly spending breakdown <ArrowRight className="ml-1 inline size-4" aria-hidden="true" /></Link></div>
                    </form>
                  </div>
                )}
              </div>
            </section>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1EAE1] bg-white px-4 py-3"><p className="flex items-center gap-2 text-xs leading-5 text-[#687B6C]"><ClipboardList className="size-4 shrink-0 text-[#5F8A67]" aria-hidden="true" />Visit-specific medical and grooming summaries stay in Care History. The two-week Care Summary brings those sources together.</p><Link to="/account/reports" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#3F7652]">Care History <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
          </>
        )}
      </AccountContentContainer>
    </div>
  );
}
