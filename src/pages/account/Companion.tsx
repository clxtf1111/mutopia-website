import { useEffect, useMemo, useRef, useState, type ChangeEvent, type Dispatch, type FormEvent, type SetStateAction } from "react";
import { ArrowRight, Camera, Check, ChevronRight, ClipboardList, FileHeart, HeartPulse, Mic, MicOff, PawPrint, Receipt, Scissors, Sparkles, Stethoscope, Store } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { Icon } from "@/components/common/Icon";
import { buildImageUrl, type PetOut } from "@/lib/api";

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
  { key: "appetite", title: "Appetite", question: "Eating as usual?", options: ["Normal", "Changed", "Skip"], detailWhen: "Changed", detailLabel: "What changed about eating or drinking?", detailPrompt: "For example: ate less, skipped a meal, or drank more water…" },
  { key: "stool", title: "Stool", question: "Any change today?", options: ["Normal", "Changed", "Skip"], detailWhen: "Changed", detailLabel: "What was different about the stool?", detailPrompt: "For example: softer, harder, different colour, or a different number of times…" },
  { key: "mood", title: "Mood", question: "How was their mood?", options: ["Good", "Different", "Skip"], detailWhen: "Different", detailLabel: "What felt different about their mood?", detailPrompt: "For example: more anxious, quieter, restless, or less playful…" },
  { key: "activity", title: "Activity", question: "How did they move today?", options: ["Walked / played", "Less active", "Skip"], detailWhen: "Less active", detailLabel: "What did you notice about their activity?", detailPrompt: "For example: shorter walk, slower pace, or skipped play…" },
];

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
  const [scenario, setScenario] = useState<Scenario>("daily");
  const [dailyValues, setDailyValues] = useState<Record<DailyKey, string>>({ appetite: "", stool: "", mood: "", activity: "" });
  const [dailyDetails, setDailyDetails] = useState<Record<DailyKey, string>>({ appetite: "", stool: "", mood: "", activity: "" });
  const [dailyNote, setDailyNote] = useState("");
  const [dailySaved, setDailySaved] = useState(false);
  const [dailyError, setDailyError] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(() => {
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    return today.toISOString().slice(0, 10);
  });
  const [expenseCategory, setExpenseCategory] = useState("Supplies");
  const [expensePetId, setExpensePetId] = useState("");
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  const [expenseError, setExpenseError] = useState("");
  const [expenseSaved, setExpenseSaved] = useState(false);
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
  const submitDaily = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selectedAny = Object.values(dailyValues).some(Boolean) || dailyNote.trim();
    if (!selectedAny) {
      setDailyError("Choose at least one quick answer or add a note.");
      return;
    }
    const missingDetails = dailyQuestions.find((question) => dailyValues[question.key] === question.detailWhen && !dailyDetails[question.key].trim());
    if (missingDetails) {
      setDailyError(`Add a detail for ${missingDetails.title.toLowerCase()} so you can remember what changed.`);
      return;
    }
    setDailyError("");
    setDailySaved(true);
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

  const submitExpenseDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(expenseAmount);
    if (!expenseDescription.trim() && !expenseFile) {
      setExpenseError("Describe the purchase or add a receipt/order screenshot.");
      return;
    }
    if (!expenseAmount && !expenseFile) {
      setExpenseError("Add the amount, or attach the receipt so it can be checked later.");
      return;
    }
    if (expenseAmount && (!Number.isFinite(amount) || amount <= 0)) {
      setExpenseError("Enter a valid amount.");
      return;
    }
    setExpenseError("");
    setExpenseSaved(true);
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
          Design preview: voice dictation, uploaded records, and saved reports are not connected to your account yet. Drafts remain on this screen.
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
                      <div className="mt-4"><VoiceTextarea id="daily-note" label="Anything else beyond the answers above? (optional)" value={dailyNote} onChange={(value) => { setDailyNote(value); setDailySaved(false); }} placeholder="Add another observation that wasn’t covered above…" rows={2} onMicClick={() => startVoiceInput("daily-note", dailyNote, setDailyNote)} listening={speechField === "daily-note"} /></div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">{dailyError && <p role="alert" className="w-full rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{dailyError}</p>}<button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Save daily check-in <ArrowRight className="size-4" aria-hidden="true" /></button>{dailySaved && <span role="status" className="text-sm font-semibold text-[#416B4A]">Preview saved on this screen.</span>}<Link to="/account/reports" className="ml-auto text-sm font-semibold text-[#3F7652] hover:text-[#315F42]">View Care History</Link></div>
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
                      <VoiceTextarea id="expense-description" label="What did you buy or pay for?" value={expenseDescription} onChange={(value) => updateExpenseField(() => setExpenseDescription(value))} placeholder="For example: food and treats from the pet shop…" rows={2} onMicClick={() => startVoiceInput("expense-description", expenseDescription, setExpenseDescription)} listening={speechField === "expense-description"} />
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-xs font-semibold text-[#58715D]">Amount<input type="number" min="0.01" step="0.01" value={expenseAmount} onChange={(event) => updateExpenseField(() => setExpenseAmount(event.target.value))} placeholder="$0.00" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
                        <label className="text-xs font-semibold text-[#58715D]">Date<input type="date" value={expenseDate} onChange={(event) => updateExpenseField(() => setExpenseDate(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal text-[#3D5142]" /></label>
                        <label className="text-xs font-semibold text-[#58715D]">Category<select value={expenseCategory} onChange={(event) => updateExpenseField(() => setExpenseCategory(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option>Food & treats</option><option>Medical</option><option>Grooming</option><option>Supplies</option><option>Daycare & training</option><option>Travel & activities</option><option>Other</option></select></label>
                        <label className="text-xs font-semibold text-[#58715D]">Pet (optional)<select value={expensePetId} onChange={(event) => updateExpenseField(() => setExpensePetId(event.target.value))} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal text-[#3D5142]"><option value="">Household / more than one pet</option>{pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label>
                      </div>
                      <input ref={expenseFileRef} type="file" accept="image/*,.pdf,application/pdf" multiple capture="environment" className="sr-only" onChange={(event) => updateExpenseField(() => setExpenseFile(event.target.files?.[0] ?? null))} aria-label="Attach a receipt or online order screenshot" />
                      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-[#BBD3BE] bg-[#FBFDFB] p-3"><button type="button" onClick={() => expenseFileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-sm font-semibold text-[#3F7652] hover:bg-[#EEF6EE]"><Camera className="size-4" aria-hidden="true" /> Add receipt or order screenshot</button><span className="text-xs text-[#718174]">Photo, screenshot, or PDF · optional if you describe the purchase</span>{expenseFile && <span className="w-full text-xs font-semibold text-[#416B4A]">{expenseFile.name} · preview only</span>}</div>
                      {expenseError && <p role="alert" className="rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{expenseError}</p>}
                      <div className="flex flex-wrap items-center gap-3"><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Add spending note <ArrowRight className="size-4" aria-hidden="true" /></button>{expenseSaved && <span role="status" className="text-sm font-semibold text-[#416B4A]">Preview captured on this screen; not uploaded.</span>}<Link to="/account/expenses" className="ml-auto text-sm font-semibold text-[#3F7652] hover:text-[#315F42]">View monthly spending breakdown <ArrowRight className="ml-1 inline size-4" aria-hidden="true" /></Link></div>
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
