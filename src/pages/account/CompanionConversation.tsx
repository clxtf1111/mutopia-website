import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowRight, Camera, Check, ChevronDown, ClipboardList, FileHeart, HeartPulse, Mic, MicOff, Paperclip, Receipt, Scissors, Send, Sparkles, Stethoscope } from "lucide-react";
import { Link } from "react-router-dom";
import { createMedicalVisit, createPetSpend, extractPetSpendReceipt, getCompanionChatCapability, savePetDailyLog, sendCompanionChat, uploadMedicalVisitDocument, uploadPetSpendReceipt, type PetOut, type PetSpendingCategory } from "@/lib/api";

export type CompanionScenario = "daily" | "spending" | "grooming" | "medical" | "chat";
type AnswerMap = Record<string, string>;
type Message = { id: number; role: "assistant" | "user"; text: string; files?: string[] };
type Step = {
  id: string;
  prompt: string;
  field: string;
  kind: "choice" | "text" | "number" | "date" | "upload";
  options?: string[];
  optional?: boolean;
  placeholder?: string;
  accept?: string;
  multiple?: boolean;
};
type Props = {
  pet: PetOut;
  pets: PetOut[];
  previewMode: boolean;
  initialScenario: CompanionScenario;
  todayCheckIn: "loading" | "saved" | "missing" | "unavailable";
  onDailySaved: () => void;
};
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
type SpeechWindow = Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };

const scenarioItems: { id: CompanionScenario; label: string; icon: typeof HeartPulse }[] = [
  { id: "daily", label: "Daily check-in", icon: HeartPulse },
  { id: "spending", label: "Pet spending", icon: Receipt },
  { id: "grooming", label: "Grooming", icon: Scissors },
  { id: "medical", label: "Medical visit", icon: Stethoscope },
  { id: "chat", label: "Ask Companion", icon: Sparkles },
];

const scenarioNames: Record<CompanionScenario, string> = {
  daily: "Daily check-in",
  spending: "Pet spending",
  grooming: "Grooming",
  medical: "Medical visit",
  chat: "Ask Companion",
};

const spendingCategoryMap: Record<string, PetSpendingCategory> = {
  "Food & treats": "food",
  Medical: "medical",
  Grooming: "grooming",
  Supplies: "supplies",
  "Daycare & training": "daycare_training",
  Other: "other",
};

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function createSpendingSubmissionKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `spend-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createMedicalSubmissionKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `medical-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function friendlyDate(value: string) {
  if (!value) return "date not added";
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

function getSteps(scenario: CompanionScenario, petName: string, pets: PetOut[], answers: AnswerMap): Step[] {
  if (scenario === "chat") return [];
  if (scenario === "daily") {
    const steps: Step[] = [
      { id: "checkinDate", field: "Check-in date", prompt: `Is this check-in for today, or are you remembering another day for ${petName}?`, kind: "date" },
      { id: "appetite", field: "Appetite", prompt: `Has ${petName} been eating as usual?`, kind: "choice", options: ["Normal", "Changed"] },
    ];
    if (answers.appetite === "Changed") steps.push({ id: "appetite_detail", field: "Appetite details", prompt: "What changed with their eating or drinking? A short note is enough.", kind: "text", placeholder: "For example, ate less or skipped breakfast…" });
    steps.push({ id: "stool", field: "Stool", prompt: "How was their stool today?", kind: "choice", options: ["Normal", "Changed"] });
    if (answers.stool === "Changed") steps.push({ id: "stool_detail", field: "Stool details", prompt: "What was different? You can mention texture, colour, or frequency.", kind: "text", placeholder: "For example, softer than usual…" });
    steps.push({ id: "mood", field: "Mood", prompt: `How was ${petName}’s mood?`, kind: "choice", options: ["Good", "Different"] });
    if (answers.mood === "Different") steps.push({ id: "mood_detail", field: "Mood details", prompt: "What felt different about their mood or behaviour?", kind: "text", placeholder: "For example, quieter, anxious, or less playful…" });
    steps.push({ id: "activity", field: "Activity", prompt: "How did they move today—walk, play, or rest more than usual?", kind: "choice", options: ["Walked / played", "Less active"] });
    if (answers.activity === "Less active") steps.push({ id: "activity_detail", field: "Activity details", prompt: "What did you notice about their activity?", kind: "text", placeholder: "For example, shorter walk or skipped play…" });
    if (answers.activity === "Walked / played") steps.push({ id: "activity_amount", field: "Activity details", prompt: "Want to add a rough walk or play duration or distance? This is optional.", kind: "text", optional: true, placeholder: "For example, a 25-minute walk…" });
    steps.push(
      { id: "water", field: "Water", prompt: "Anything different about water or drinking today? Skip if there’s nothing to note.", kind: "text", optional: true, placeholder: "For example, drank more than usual…" },
      { id: "medication", field: "Medication", prompt: "Did you give any medication today that you want to remember?", kind: "text", optional: true, placeholder: "Medicine and dose, if known…" },
      { id: "dailyExtra", field: "Anything else", prompt: "Anything else to remember about today?", kind: "text", optional: true, placeholder: "Another small observation…" },
    );
    return steps;
  }

  if (scenario === "spending") {
    const steps: Step[] = [
    { id: "receipt", field: "Receipt or order image", prompt: "Want to add a receipt photo or online order screenshot first? You can skip it and just tell me what you bought.", kind: "upload", optional: true, accept: "image/jpeg,image/png,image/webp", placeholder: "Add receipt photo" },
    { id: "purchase", field: "Purchase", prompt: "What did you buy or pay for? A few words is enough.", kind: "text", optional: Boolean(answers.receipt), placeholder: "Food, a vet visit, a toy…" },
    { id: "amount", field: "Amount", prompt: "What was the total in Canadian dollars? If you added a receipt, check the currency and enter the final CAD amount.", kind: "number", placeholder: "For example, 42.50" },
    { id: "spendDate", field: "Purchase date", prompt: "Was that today, or on another date?", kind: "date" },
    { id: "category", field: "Category", prompt: "Which category fits best?", kind: "choice", options: ["Food & treats", "Medical", "Grooming", "Supplies", "Daycare & training", "Other"] },
    { id: "spendPet", field: "Pet", prompt: "Was this for ${petName}, another pet, or shared across the household?", kind: "choice", options: [...pets.map((pet) => pet.name), "Household / multiple pets"] },
    ];
    return steps.map((step) => ({ ...step, prompt: step.prompt.replace(/\$\{petName\}/g, petName) }));
  }

  if (scenario === "medical") return [
    { id: "visitDate", field: "Visit date", prompt: "Was the clinic visit today, or another day?", kind: "date" },
    { id: "reason", field: "Reason for visit", prompt: `What brought ${petName} to the clinic?`, kind: "text", placeholder: "For example, itchy skin or a routine check-up…" },
    { id: "symptoms", field: "What you noticed", prompt: "What changes or symptoms did you notice beforehand, and when did they start?", kind: "text", optional: true, placeholder: "Tell me what you observed…" },
    { id: "clinic", field: "Clinic", prompt: "Which clinic did you visit? You can skip this if you’d rather not add it.", kind: "text", optional: true, placeholder: "Clinic or veterinarian name…" },
    { id: "findings", field: "Clinic findings", prompt: "What did the veterinarian explain or find? You can use their own words from the paperwork.", kind: "text", optional: true, placeholder: "Diagnosis, test result, or explanation…" },
    { id: "medication", field: "Medication or treatment", prompt: "Was any medication or treatment recommended? Include the instructions if you have them.", kind: "text", optional: true, placeholder: "Name, dose, or treatment…" },
    { id: "followUp", field: "Care instructions", prompt: "What should you monitor, and is there a follow-up date to remember?", kind: "text", optional: true, placeholder: "Follow-up instructions…" },
    { id: "documents", field: "Clinic documents", prompt: "Would you like to attach a visit note, test result, prescription, or invoice?", kind: "upload", optional: true, accept: "image/*,.pdf,application/pdf", multiple: true, placeholder: "Add clinic documents" },
    { id: "medicalCost", field: "Visit cost", prompt: "Do you want to include what the visit cost? This is optional.", kind: "number", optional: true, placeholder: "Amount in CAD…" },
    { id: "medicalExtra", field: "Anything else", prompt: "Is there anything else about this visit you’d like to remember?", kind: "text", optional: true, placeholder: "Another detail…" },
  ];

  return [{
    id: "groomingAction",
    field: "Grooming next step",
    prompt: `What would you like to do for ${petName}?`,
    kind: "choice",
    options: ["Book At Your Door Grooming", "I’m at a salon now", "See past grooming summaries"],
  }];
}

function flowGuideSteps(scenario: CompanionScenario, petName: string, pets: PetOut[]) {
  if (scenario === "daily") {
    const branches = [
      { appetite: "Changed", stool: "Changed", mood: "Different", activity: "Less active" },
      { appetite: "Changed", stool: "Changed", mood: "Different", activity: "Walked / played" },
    ];
    const byId = new Map<string, Step>();
    branches.flatMap((answers) => getSteps(scenario, petName, pets, answers)).forEach((step) => byId.set(step.id, step));
    const order = ["checkinDate", "appetite", "appetite_detail", "stool", "stool_detail", "mood", "mood_detail", "activity", "activity_detail", "activity_amount", "water", "medication", "dailyExtra"];
    return order.map((id) => byId.get(id)).filter((step): step is Step => Boolean(step));
  }
  if (scenario === "spending") return getSteps(scenario, petName, pets, { receipt: "Receipt attached" });
  if (scenario === "chat") return [];
  return getSteps(scenario, petName, pets, {});
}

function flowBranchNote(scenario: CompanionScenario, stepId: string) {
  const branches: Record<string, string> = {
    appetite_detail: "Shown when appetite is marked Changed",
    stool_detail: "Shown when stool is marked Changed",
    mood_detail: "Shown when mood is marked Different",
    activity_detail: "Shown when activity is marked Less active",
    activity_amount: "Shown when activity is marked Walked / played",
    purchase: "Can be skipped when a receipt is attached",
  };
  return branches[stepId] ?? (scenario === "daily" && ["water", "medication", "dailyExtra"].includes(stepId) ? "Optional question" : "");
}

function MessageBubble({ message, petName }: { message: Message; petName: string }) {
  return (
    <div className={`flex items-end gap-2.5 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
      {message.role === "assistant" && <span className="mb-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E8F2E8] text-[#3F7652]"><Sparkles className="size-4" aria-hidden="true" /></span>}
      <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[78%] ${message.role === "assistant" ? "rounded-bl-sm border border-[#E3ECE3] bg-white text-[#4E6251]" : "rounded-br-sm bg-[#3F7652] text-white"}`}>
        <p className="whitespace-pre-wrap">{message.text}</p>
        {message.files?.length ? <ul className={`mt-2 space-y-1 border-t pt-2 text-xs ${message.role === "assistant" ? "border-[#E8F0E8] text-[#5C715F]" : "border-white/20 text-white/90"}`}>{message.files.map((file) => <li key={file} className="flex items-center gap-1.5"><Paperclip className="size-3" aria-hidden="true" />{file}</li>)}</ul> : null}
      </div>
      {message.role === "user" && <span className="mb-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F1F5F1] text-[#58715D] text-[9px] font-bold" aria-label={petName + "’s owner"}>YOU</span>}
    </div>
  );
}

function FlowGuide({ scenario, petName, pets, currentStepId, answers, previewMode }: { scenario: CompanionScenario; petName: string; pets: PetOut[]; currentStepId: string | null; answers: AnswerMap; previewMode: boolean }) {
  const plannedSteps = flowGuideSteps(scenario, petName, pets);
  const completedCount = plannedSteps.filter((step) => answers[step.id]?.trim()).length;
  return (
    <div className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-[.13em] text-[#64866A]">Tester view</p><h3 className="mt-1 font-comfortaa text-base font-bold text-[#315B42]">Conversation flow</h3></div><span className="rounded-full bg-[#F0F7F0] px-2.5 py-1 text-[10px] font-bold text-[#58715D]">{previewMode ? "Preview only" : "Test guide"}</span></div>
      <p className="mt-2 text-xs leading-5 text-[#718174]">See the exact Companion prompts, fields collected, and conditional questions without finishing the conversation.</p>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-[#F7FBF7] px-3 py-2"><span className="text-xs font-semibold text-[#58715D]">{scenarioNames[scenario]}</span><span className="text-[10px] tabular-nums text-[#718174]">{completedCount} answered</span></div>
      {scenario === "chat" ? <p className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#687B6C]">Free chat first explains what information would be sent to the configured AI service and asks the user to consent. It is currently unavailable where AI chat is disabled.</p> : <ol className="mt-3 space-y-2.5">{plannedSteps.map((step, index) => {
        const finished = Boolean(answers[step.id]?.trim());
        const current = step.id === currentStepId;
        const branchNote = flowBranchNote(scenario, step.id);
        return <li key={step.id} aria-current={current ? "step" : undefined} className="flex gap-2.5"><span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${finished ? "bg-[#E3F0E3] text-[#416B4A]" : current ? "bg-[#3F7652] text-white" : "bg-[#F1F4F1] text-[#829184]"}`}>{finished ? <Check className="size-3" aria-hidden="true" /> : index + 1}</span><div className={`min-w-0 text-xs leading-5 ${current ? "font-bold text-[#315B42]" : "text-[#687B6C]"}`}><p>{step.prompt}</p><p className="mt-0.5 text-[10px] font-medium text-[#829184]">Collects: {step.field}{branchNote ? ` · ${branchNote}` : step.optional ? " · Optional" : ""}</p></div></li>;
      })}</ol>
      }
      <div className="mt-4 border-t border-[#E8F0E8] pt-3"><p className="text-[10px] font-bold uppercase tracking-wide text-[#64866A]">When reminders appear</p><div className="mt-2 space-y-2 text-xs leading-5 text-[#687B6C]"><p><strong className="text-[#526B57]">Daily check-in:</strong> appears after 9 a.m. Vancouver time if this pet has no saved check-in for today.</p><p><strong className="text-[#526B57]">Grooming due:</strong> appears when a grooming frequency is set and the last completed salon or At Your Door service is past due.</p><p><strong className="text-[#526B57]">Supplies running low:</strong> appears when a tracked household item is below its owner-set threshold; the reminder repeats weekly.</p><p><strong className="text-[#526B57]">Care Summary:</strong> a two-week summary is generated every other Monday for pets with care records and appears in notifications.</p><p><strong className="text-[#526B57]">Groomer arriving:</strong> an At Your Door booking sends this update when the groomer checks in; salon handoffs do not create booking alerts.</p></div></div>
      {previewMode && <div className="mt-4 rounded-xl bg-[#FBF6EE] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-[#9A7140]">Example notifications · sample only</p><p className="mt-2 text-xs leading-5 text-[#755B3B]">“Mochi’s grooming may be due soon.”<br />“Your two-week Care Summary is ready.”<br />“Your groomer is on the way.”</p></div>}
    </div>
  );
}

export default function CompanionConversation({ pet, pets, previewMode, initialScenario, todayCheckIn, onDailySaved }: Props) {
  const [scenario, setScenario] = useState<CompanionScenario>(initialScenario);
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentStepId, setCurrentStepId] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickedDate, setPickedDate] = useState(today());
  const [draft, setDraft] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [receiptConsentOpen, setReceiptConsentOpen] = useState(false);
  const [receiptOcrApplied, setReceiptOcrApplied] = useState(false);
  const [receiptCurrency, setReceiptCurrency] = useState<string | null>(null);
  const [receiptSourceAmount, setReceiptSourceAmount] = useState<string | null>(null);
  const [isReadingReceipt, setIsReadingReceipt] = useState(false);
  const [medicalFiles, setMedicalFiles] = useState<File[]>([]);
  const [showSummary, setShowSummary] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [chatAvailable, setChatAvailable] = useState(false);
  const [chatCapabilityLoading, setChatCapabilityLoading] = useState(false);
  const [chatConsentChecked, setChatConsentChecked] = useState(false);
  const [chatConsentAccepted, setChatConsentAccepted] = useState(false);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [testGuideOpen, setTestGuideOpen] = useState(false);
  const [resetSequence, setResetSequence] = useState(0);
  const [messageNumber, setMessageNumber] = useState(2);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const spendingSubmissionKeyRef = useRef("");
  const medicalSubmissionKeyRef = useRef("");
  const chatRequestIdRef = useRef(0);
  const messageListRef = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => getSteps(scenario, pet.name, pets, answers), [scenario, pet.name, pets, answers]);
  const currentStep = currentStepId ? steps.find((step) => step.id === currentStepId) ?? null : null;
  const scenarioTitle = scenarioNames[scenario];

  useEffect(() => {
    chatRequestIdRef.current += 1;
    setIsSendingChat(false);
    if (scenario === "chat") {
      setAnswers({});
      setMessages([{ id: 1, role: "assistant", text: `Hi! Ask me anything about ${pet.name}’s everyday care. I can help organize what you notice and suggest a next step.` }]);
      setCurrentStepId(null);
      setMessageNumber(2);
      setDatePickerOpen(false);
      setPickedDate(today());
      setDraft("");
      setReceipt(null);
      setReceiptConsentOpen(false);
      setReceiptOcrApplied(false);
      setReceiptCurrency(null);
      setReceiptSourceAmount(null);
      setMedicalFiles([]);
      setShowSummary(false);
      setSaveMessage("");
      setErrorMessage("");
      setChatConsentChecked(false);
      setChatConsentAccepted(false);
      if (previewMode) {
        setChatAvailable(false);
        setChatCapabilityLoading(false);
        return;
      }
      let active = true;
      setChatCapabilityLoading(true);
      void getCompanionChatCapability()
        .then((capability) => { if (active) setChatAvailable(capability.enabled); })
        .catch(() => { if (active) setChatAvailable(false); })
        .finally(() => { if (active) setChatCapabilityLoading(false); });
      return () => { active = false; };
    }
    const opening = scenario === "daily"
      ? `Hi! I’m here for ${pet.name}’s everyday care. Let’s keep a quick note together.`
      : `Hi! I can help with ${scenarioTitle.toLowerCase()} for ${pet.name}. I’ll ask one thing at a time.`;
    const first = getSteps(scenario, pet.name, pets, {})[0];
    if (scenario === "spending") spendingSubmissionKeyRef.current = "";
    if (scenario === "medical") medicalSubmissionKeyRef.current = "";
    setAnswers({});
    setMessages([{ id: 1, role: "assistant", text: opening }, { id: 2, role: "assistant", text: first.prompt }]);
    setCurrentStepId(first.id);
    setMessageNumber(3);
    setDatePickerOpen(false);
    setPickedDate(today());
    setDraft("");
    setReceipt(null);
    setReceiptConsentOpen(false);
    setReceiptOcrApplied(false);
    setReceiptCurrency(null);
    setReceiptSourceAmount(null);
    setIsReadingReceipt(false);
    setMedicalFiles([]);
    setShowSummary(false);
    setSaveMessage("");
    setErrorMessage("");
  }, [scenario, pet.id, pet.name, pets, scenarioTitle, resetSequence, previewMode]);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, showSummary]);

  useEffect(() => () => speechRef.current?.stop(), []);

  const addMessages = (next: Array<Omit<Message, "id">>) => {
    setMessages((current) => [...current, ...next.map((message) => ({ ...message, id: messageNumber + next.indexOf(message) }))]);
    setMessageNumber((current) => current + next.length);
  };

  const submitAnswer = (rawAnswer: string, files?: string[]) => {
    if (!currentStep) return;
    if (currentStep.id === "checkinDate" && rawAnswer === "Another date" || currentStep.id === "spendDate" && rawAnswer === "Another date" || currentStep.id === "visitDate" && rawAnswer === "Another date") {
      addMessages([{ role: "user", text: "Another date" }, { role: "assistant", text: "Sure. Choose the date you went." }]);
      setDatePickerOpen(true);
      setErrorMessage("");
      return;
    }
    let value = rawAnswer;
    if (["checkinDate", "spendDate", "visitDate"].includes(currentStep.id) && rawAnswer === "Today") value = today();
    if (currentStep.optional && rawAnswer === "Skip") value = "";
    if (!currentStep.optional && !value.trim()) {
      setErrorMessage("Please answer this question, or choose one of the quick replies.");
      return;
    }
    const nextAnswers = { ...answers, [currentStep.id]: value };
    if (scenario === "daily" && ["appetite", "stool", "mood", "activity"].includes(currentStep.id)) {
      if (currentStep.id === "appetite" || currentStep.id === "stool") nextAnswers[currentStep.id] = rawAnswer === "Normal" ? "Normal" : "Changed";
      if (currentStep.id === "mood") nextAnswers.mood = rawAnswer === "Good" ? "Good" : "Different";
      if (currentStep.id === "activity") nextAnswers.activity = rawAnswer === "Walked / played" ? "Walked / played" : "Less active";
    }
    setAnswers(nextAnswers);
    setDatePickerOpen(false);
    setDraft("");
    setErrorMessage("");
    const displayAnswer = rawAnswer === "Today" ? `Today · ${friendlyDate(today())}` : ["checkinDate", "spendDate", "visitDate"].includes(currentStep.id) ? friendlyDate(value) : rawAnswer || "Skip for now";
    const activeIndex = steps.findIndex((step) => step.id === currentStep.id);
    const nextSteps = getSteps(scenario, pet.name, pets, nextAnswers);
    const nextStep = nextSteps[activeIndex + 1];
    if (nextStep) {
      addMessages([{ role: "user", text: displayAnswer, ...(files?.length ? { files } : {}) }, { role: "assistant", text: nextStep.prompt }]);
      setCurrentStepId(nextStep.id);
    } else {
      const doneText = scenario === "grooming" ? "Great, here’s the next step." : scenario === "medical" ? `Thanks. I’ve gathered the visit details for ${pet.name}. Review the draft below and correct anything before it is saved.` : scenario === "daily" ? `Thanks for the update about ${pet.name}. Here’s what I heard—check it before saving.` : "Got it. Here’s the spending record for you to review.";
      addMessages([{ role: "user", text: displayAnswer, ...(files?.length ? { files } : {}) }, { role: "assistant", text: doneText }]);
      setCurrentStepId(null);
      setShowSummary(true);
    }
  };

  const sendChat = async () => {
    const content = draft.trim();
    if (!content || !chatConsentAccepted || !chatAvailable || isSendingChat) return;
    setDraft("");
    setErrorMessage("");
    setIsSendingChat(true);
    const requestId = ++chatRequestIdRef.current;
    const userMessageId = Date.now();
    setMessages((current) => [...current, { id: userMessageId, role: "user", text: content }]);
    try {
      const history = [
        ...messages.filter((message) => message.role === "assistant" || message.role === "user").map((message) => ({ role: message.role, content: message.text })),
        { role: "user" as const, content },
      ].slice(-12);
      const response = await sendCompanionChat({ petId: pet.id, messages: history, externalAiConsent: true });
      if (chatRequestIdRef.current === requestId) setMessages((current) => [...current, { id: Date.now() + 1, role: "assistant", text: response.reply }]);
    } catch (error) {
      if (chatRequestIdRef.current === requestId) setErrorMessage(error instanceof Error ? error.message : "Pet Companion could not reply right now.");
    } finally {
      if (chatRequestIdRef.current === requestId) setIsSendingChat(false);
    }
  };

  const endChat = () => {
    chatRequestIdRef.current += 1;
    speechRef.current?.stop();
    setListening(false);
    setDraft("");
    setErrorMessage("");
    setChatConsentChecked(false);
    setChatConsentAccepted(false);
    setMessages([{ id: Date.now(), role: "assistant", text: `Hi! Ask me anything about ${pet.name}’s everyday care. I can help organize what you notice and suggest a next step.` }]);
  };

  const sendDraft = (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault();
    if (scenario === "chat") { void sendChat(); return; }
    if (!draft.trim()) {
      setErrorMessage("Type a reply or tap one of the quick answers.");
      return;
    }
    submitAnswer(draft.trim());
  };

  const handleFileChange = (files: FileList | null) => {
    if (!currentStep || !files?.length) return;
    const selected = Array.from(files);
    if (currentStep.id === "receipt") {
      setReceipt(selected[0]);
      setReceiptConsentOpen(true);
      setReceiptOcrApplied(false);
      setReceiptCurrency(null);
      setReceiptSourceAmount(null);
      setErrorMessage("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (currentStep.id === "documents") setMedicalFiles(selected);
    const names = selected.map((file) => file.name);
    submitAnswer(`Attached ${names.length === 1 ? names[0] : `${names.length} files`}`, names);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const scanReceiptWithAI = async () => {
    if (!receipt) return;
    if (previewMode) {
      setErrorMessage("Local preview does not send receipt photos to an AI service. Continue manually instead.");
      return;
    }
    setIsReadingReceipt(true);
    setErrorMessage("");
    try {
      // This action follows the adjacent disclosure and is the user's per-photo consent.
      const extracted = await extractPetSpendReceipt(receipt, true);
      const categoryLabel = Object.entries(spendingCategoryMap).find(([, value]) => value === extracted.category)?.[0] ?? "Other";
      const currency = extracted.currency?.trim().toUpperCase() || null;
      const sourceAmount = extracted.amount?.trim() || null;
      setAnswers((current) => ({
        ...current,
        purchase: extracted.description,
        amount: currency === "CAD" ? sourceAmount ?? "" : "",
        spendDate: extracted.spend_date ?? "",
        category: categoryLabel,
        merchant: extracted.merchant,
        spendPet: pet.name,
      }));
      setReceiptCurrency(currency);
      setReceiptSourceAmount(sourceAmount);
      setReceiptOcrApplied(true);
      setReceiptConsentOpen(false);
      setCurrentStepId(null);
      setShowSummary(true);
      addMessages([
        { role: "user", text: `Attached ${receipt.name}`, files: [receipt.name] },
        { role: "assistant", text: "I’ve read the receipt. Please check the purchase details below and correct anything I misread before saving." },
      ]);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not read this receipt. You can enter the details yourself.");
    } finally {
      setIsReadingReceipt(false);
    }
  };

  const chooseScenario = (next: CompanionScenario) => {
    if (next === "spending") spendingSubmissionKeyRef.current = "";
    if (next === "medical") medicalSubmissionKeyRef.current = "";
    if (next !== scenario) setScenario(next);
    else setResetSequence((current) => current + 1);
  };

  const startVoice = () => {
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice("Voice input is not available in this browser. You can still type or use your device’s dictation.");
      return;
    }
    speechRef.current?.stop();
    const recognition = new SpeechRecognition();
    recognition.lang = "en-CA";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => setDraft(Array.from(event.results).map((result) => result[0]?.transcript ?? "").join(" ").trim());
    recognition.onerror = () => { setListening(false); setVoiceNotice("Microphone access was not available. Check browser permission and try again."); };
    recognition.onend = () => setListening(false);
    speechRef.current = recognition;
    setListening(true);
    setVoiceNotice("Listening… speak naturally, then tap the microphone to finish.");
    recognition.start();
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendDraft();
    }
  };

  const saveDaily = async () => {
    const date = answers.checkinDate || today();
    const hasMissingDetail = (answers.appetite === "Changed" && !answers.appetite_detail?.trim()) || (answers.stool === "Changed" && !answers.stool_detail?.trim()) || (answers.mood === "Different" && !answers.mood_detail?.trim()) || (answers.activity === "Less active" && !answers.activity_detail?.trim());
    if (hasMissingDetail) { setErrorMessage("Add the detail for the change you reported before saving."); return; }
    setIsSaving(true); setErrorMessage("");
    if (previewMode) { setSaveMessage("Preview only — this check-in was not saved."); setIsSaving(false); return; }
    try {
      const note = [answers.activity_detail ? `Activity note: ${answers.activity_detail}` : "", answers.activity_amount ? `Activity: ${answers.activity_amount}` : "", answers.dailyExtra ?? ""].filter(Boolean).join("\n");
      await savePetDailyLog(pet.id, {
        log_date: date,
        appetite_status: answers.appetite === "Changed" ? "changed" : "normal",
        appetite_details: answers.appetite_detail ?? "",
        mood_status: answers.mood === "Different" ? "different" : "good",
        mood_details: answers.mood_detail ?? "",
        stool_status: answers.stool === "Changed" ? "changed" : "normal",
        stool_details: answers.stool_detail ?? "",
        activity_minutes: null,
        activity_distance_km: null,
        water_note: answers.water ?? "",
        medication_note: answers.medication ?? "",
        notes: [`Movement today: ${answers.activity ?? "Walked / played"}`, note].filter(Boolean).join("\n"),
      });
      onDailySaved();
      setSaveMessage(`${pet.name}’s check-in was saved to Care History.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save this check-in.");
    } finally { setIsSaving(false); }
  };

  const saveSpend = async () => {
    const amount = Number(answers.amount);
    if (!Number.isFinite(amount) || amount <= 0) { setErrorMessage("I still need the total amount before I can save this expense."); return; }
    if (!answers.spendDate) { setErrorMessage("Please confirm the purchase date before saving."); return; }
    if (!answers.category || !spendingCategoryMap[answers.category]) { setErrorMessage("Please choose a spending category before saving."); return; }
    setIsSaving(true); setErrorMessage("");
    if (previewMode) { setSaveMessage("Preview only — this spending record was not saved."); setIsSaving(false); return; }
    const petOption = pets.find((item) => item.name === answers.spendPet);
    try {
      const saved = await createPetSpend({
        spend_date: answers.spendDate || today(),
        category: spendingCategoryMap[answers.category] ?? "other",
        amount,
        idempotency_key: spendingSubmissionKeyRef.current || (spendingSubmissionKeyRef.current = createSpendingSubmissionKey()),
        pet_id: petOption?.id ?? null,
        merchant: answers.merchant?.trim() ?? "",
        description: answers.purchase?.trim() || "Receipt attached",
      });
      if (receipt) {
        try { await uploadPetSpendReceipt(saved.id, receipt); }
        catch { setErrorMessage("The spending record was saved, but its receipt photo could not be uploaded. Retry the save to try that photo again."); return; }
      }
      setSaveMessage("The spending record was saved.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save this expense.");
    } finally { setIsSaving(false); }
  };

  const saveMedical = async () => {
    if (!answers.reason?.trim() && medicalFiles.length === 0) { setErrorMessage("Tell me the reason for the visit or attach a clinic document to make a summary."); return; }
    if (!answers.reason?.trim()) { setErrorMessage("Please add a short reason for the visit so the report can be saved."); return; }
    const costText = answers.medicalCost?.trim();
    const cost = costText ? Number(costText) : null;
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) { setErrorMessage("Enter a valid visit cost or skip this question."); return; }
    setIsSaving(true); setErrorMessage("");
    if (previewMode) { setSaveMessage("Preview only — this medical visit was not saved."); setIsSaving(false); return; }
    try {
      const visit = await createMedicalVisit(pet.id, {
        visit_date: answers.visitDate || today(),
        reason: answers.reason.trim(),
        clinic_name: answers.clinic?.trim() ?? "",
        observed_signs: answers.symptoms?.trim() ?? "",
        clinic_findings: [answers.findings, answers.medicalExtra].filter(Boolean).join("\n\n").trim(),
        treatment: answers.medication?.trim() ?? "",
        follow_up: answers.followUp?.trim() ?? "",
        cost_amount: cost,
        idempotency_key: medicalSubmissionKeyRef.current || (medicalSubmissionKeyRef.current = createMedicalSubmissionKey()),
      });
      let uploadFailed = false;
      for (const file of medicalFiles) {
        const alreadyUploaded = visit.documents.some((document) => document.filename === file.name && document.size_bytes === file.size);
        if (alreadyUploaded) continue;
        try { await uploadMedicalVisitDocument(visit.id, file); }
        catch { uploadFailed = true; }
      }
      if (uploadFailed) {
        setErrorMessage("The visit summary was saved, but one or more documents could not be uploaded. Retry the save to try those files again.");
      } else {
        setSaveMessage("The medical visit summary was saved to Care History. Clinic diagnoses and instructions remain attributed to the clinic documents.");
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save this medical visit.");
    } finally { setIsSaving(false); }
  };

  const groomingDestination = answers.groomingAction === "Book At Your Door Grooming" ? "/booking" : answers.groomingAction === "I’m at a salon now" ? "/grooming/store-qr" : previewMode ? "/preview/care-history?tab=grooming" : "/account/reports#grooming-history";
  const careHistoryDestination = previewMode ? `/preview/care-history?tab=${scenario === "medical" ? "medical" : "summary"}` : "/account/reports";
  const completedAnswers = Object.entries(answers).filter(([, value]) => value.trim());

  return (
    <div className={previewMode ? "grid gap-4 lg:grid-cols-[minmax(0,1fr)_310px]" : "grid gap-4"}>
      {previewMode && <details className="rounded-xl border border-[#D8E8D9] bg-white p-3 lg:hidden" open={testGuideOpen} onToggle={(event) => setTestGuideOpen((event.currentTarget as HTMLDetailsElement).open)}><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#315B42]">Review the test flow <ChevronDown className="size-4" aria-hidden="true" /></summary><div className="mt-3"><FlowGuide scenario={scenario} petName={pet.name} pets={pets} currentStepId={currentStepId} answers={answers} previewMode={previewMode} /></div></details>}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-[#D8E8D9] bg-white shadow-sm" aria-label={`${scenarioTitle} conversation`}>
        <header className="flex flex-wrap items-center gap-3 border-b border-[#E8F0E8] px-4 py-4 sm:px-5"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#3F7652]"><Sparkles className="size-5" aria-hidden="true" /></span><div className="min-w-0"><h2 className="font-comfortaa text-sm font-bold text-[#315B42]">Pet Companion</h2><p className="mt-1 text-xs text-[#66796A]">Talking about {pet.name}</p></div><span className="ml-auto rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">{scenarioTitle}</span></header>

        <nav className="flex gap-2 overflow-x-auto border-b border-[#E8F0E8] px-4 py-3 sm:px-5" aria-label="Care topics">{scenarioItems.map(({ id, label, icon: ItemIcon }) => <button key={id} type="button" onClick={() => chooseScenario(id)} aria-pressed={scenario === id} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${scenario === id ? "border-[#7EAA82] bg-[#EAF4EA] text-[#315B42]" : "border-[#E2EAE2] bg-white text-[#647565] hover:border-[#A9C8AD]"}`}><ItemIcon className="size-4" aria-hidden="true" />{label}</button>)}</nav>

        {previewMode && <div className="flex items-start gap-2 border-b border-[#E8F0E8] bg-[#F7FBF7] px-4 py-2.5 text-[11px] leading-5 text-[#58715D] sm:px-5"><ClipboardList className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Local preview · sample pet data only · no messages or records are sent or saved.</div>}

        <div ref={messageListRef} className="flex min-h-[340px] max-h-[54vh] flex-col gap-4 overflow-y-auto bg-[#FBFDFB] px-4 py-5 sm:min-h-[420px] sm:px-5 sm:py-6" aria-live="polite">{messages.map((message) => <MessageBubble key={message.id} message={message} petName={pet.name} />)}
          {showSummary && <div className="ml-10 max-w-[92%] rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:max-w-[82%]">
            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><FileHeart className="size-4" aria-hidden="true" />{scenario === "medical" ? "Medical visit draft" : scenario === "daily" ? "Today’s care note" : scenario === "spending" ? "Spending note" : "Next step"}</p>
            {scenario === "grooming" ? <><p className="text-sm leading-6 text-[#526B57]">{answers.groomingAction}</p>{previewMode ? answers.groomingAction === "See past grooming summaries" ? <Link to={groomingDestination} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-sm font-bold text-white">Open Care History<ArrowRight className="size-4" aria-hidden="true" /></Link> : <button type="button" onClick={() => setSaveMessage("Sample action only — booking and QR-code services are not connected to this preview.")} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-sm font-bold text-white">{answers.groomingAction === "I’m at a salon now" ? "Open salon QR code" : "Continue"}<ArrowRight className="size-4" aria-hidden="true" /></button> : <Link to={groomingDestination} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-sm font-bold text-white">{answers.groomingAction === "I’m at a salon now" ? "Open salon QR code" : answers.groomingAction === "See past grooming summaries" ? "Open Care History" : "Continue"}<ArrowRight className="size-4" aria-hidden="true" /></Link>}{saveMessage && <p role="status" className="mt-3 text-xs text-[#416B4A]">{saveMessage}</p>}</> : <>
              <p className="mb-3 text-sm font-bold text-[#315B42]">{pet.name} · {scenario === "spending" && receiptOcrApplied && !answers.spendDate ? "Date needs confirmation" : friendlyDate(answers.checkinDate || answers.spendDate || answers.visitDate || today())}</p>
              {scenario === "spending" && receiptOcrApplied ? <section className="space-y-3 rounded-xl bg-[#F7FBF7] p-3" aria-label="Confirm receipt details"><p className="text-xs leading-5 text-[#58715D]">Check the values read from your receipt before saving. Mutopia has not saved these details yet.</p>{receiptCurrency && receiptCurrency !== "CAD" && <p className="rounded-lg bg-[#FFF6E5] px-3 py-2 text-xs leading-5 text-[#805F20]">{receiptSourceAmount ? `The receipt total appears to be ${receiptSourceAmount} ${receiptCurrency}.` : `The receipt currency appears to be ${receiptCurrency}.`} The CAD total is left blank; convert it and confirm the amount before saving.</p>}{!receiptCurrency && receiptSourceAmount && <p className="rounded-lg bg-[#FFF6E5] px-3 py-2 text-xs leading-5 text-[#805F20]">The receipt total appears to be {receiptSourceAmount}, but its currency could not be identified. The CAD total is left blank; confirm it before saving.</p>}<div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-[#58715D]">Merchant<input value={answers.merchant ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, merchant: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm font-normal text-[#3D5142]" /></label><label className="block text-xs font-semibold text-[#58715D]">Total in CAD<input type="number" min="0.01" step="0.01" value={answers.amount ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, amount: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm font-normal text-[#3D5142]" /></label><label className="block text-xs font-semibold text-[#58715D]">Purchase date<input type="date" max={today()} value={answers.spendDate ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, spendDate: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm font-normal text-[#3D5142]" /></label><label className="block text-xs font-semibold text-[#58715D]">Category<select value={answers.category ?? "Other"} onChange={(event) => setAnswers((current) => ({ ...current, category: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm font-normal text-[#3D5142]">{Object.keys(spendingCategoryMap).map((category) => <option key={category} value={category}>{category}</option>)}</select></label><label className="block text-xs font-semibold text-[#58715D]">Pet (optional)<select value={answers.spendPet ?? pet.name} onChange={(event) => setAnswers((current) => ({ ...current, spendPet: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm font-normal text-[#3D5142]"><option value="Household / multiple pets">Household / multiple pets</option>{pets.map((item) => <option key={item.id} value={item.name}>{item.name}</option>)}</select></label></div><label className="block text-xs font-semibold text-[#58715D]">Items or purchase details<textarea rows={2} value={answers.purchase ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, purchase: event.target.value }))} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 text-sm font-normal text-[#3D5142]" /></label></section> : <dl className="space-y-2">{completedAnswers.filter(([key]) => !["checkinDate", "spendDate", "visitDate", "receipt", "documents", "spendPet"].includes(key)).map(([key, value]) => <div key={key} className="grid gap-1 border-t border-[#EEF3EE] pt-2 sm:grid-cols-[130px_1fr]"><dt className="text-xs font-semibold capitalize text-[#708173]">{key.replace(/([A-Z])/g, " $1").replace(/_/g, " ")}</dt><dd className="whitespace-pre-wrap text-sm text-[#526B57]">{value}</dd></div>)}</dl>}
              {(receipt || medicalFiles.length > 0) && <p className="mt-3 flex items-center gap-1.5 text-xs text-[#58715D]"><Paperclip className="size-3.5" aria-hidden="true" />{[receipt?.name, ...medicalFiles.map((file) => file.name)].filter(Boolean).join(" · ")}</p>}
              {scenario === "medical" && <p className="mt-3 rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs leading-5 text-[#58715D]">This is your note of what happened. Clinic diagnoses and instructions stay attributed to the veterinarian’s source documents.</p>}
              {saveMessage && <p role="status" className="mt-3 rounded-lg bg-[#F1F8F1] px-3 py-2 text-xs leading-5 text-[#416B4A]">{saveMessage}</p>}
              {errorMessage && <p role="alert" className="mt-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-xs leading-5 text-[#9B4E35]">{errorMessage}</p>}
              {!saveMessage && <div className="mt-4 flex flex-wrap items-center gap-2">{scenario === "daily" && <button type="button" onClick={() => void saveDaily()} disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-60">{isSaving ? "Saving…" : "Save check-in"}<ArrowRight className="size-4" aria-hidden="true" /></button>}{scenario === "spending" && <button type="button" onClick={() => void saveSpend()} disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-60">{isSaving ? "Saving…" : "Save spending record"}<ArrowRight className="size-4" aria-hidden="true" /></button>}{scenario === "medical" && <button type="button" onClick={() => void saveMedical()} disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-3 py-2.5 text-sm font-bold text-white disabled:opacity-60">{isSaving ? "Saving…" : "Save medical visit summary"}<ArrowRight className="size-4" aria-hidden="true" /></button>}<button type="button" onClick={() => chooseScenario(scenario)} className="rounded-lg border border-[#CFE0D0] px-3 py-2.5 text-sm font-semibold text-[#3F7652]">Start again</button><Link to={careHistoryDestination} className="ml-auto text-xs font-semibold text-[#3F7652]">Care History</Link></div>}
            </>}
          </div>}
        </div>

        {scenario === "chat" && <div className="border-t border-[#E8F0E8] bg-white px-3 py-3 sm:px-4">
          {chatCapabilityLoading ? <p className="rounded-xl bg-[#F7FBF7] p-3 text-xs text-[#718174]">Checking whether AI chat is available…</p> : !chatAvailable ? <div className="rounded-xl bg-[#F7FBF7] p-3"><p className="text-sm font-semibold text-[#315B42]">AI chat isn’t enabled in this environment.</p><p className="mt-1 text-xs leading-5 text-[#718174]">You can still use the Daily check-in, Pet spending, Grooming and Medical visit guided conversations.</p></div> : !chatConsentAccepted ? <div className="rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-3"><p className="text-xs leading-5 text-[#58715D]">Your messages and {pet.name}’s name, pet type and breed will be sent to Mutopia’s configured AI service to answer. Care history, medical records, photos and spending records are not attached automatically. Mutopia does not save this chat as a care record. Don’t include passwords or payment details. Pet Companion can help organize care, but it is not a veterinarian.</p><label className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#526B57]"><input type="checkbox" checked={chatConsentChecked} onChange={(event) => setChatConsentChecked(event.target.checked)} className="mt-0.5" />I understand and agree to send this conversation and the listed basic pet details to the configured AI service.</label><button type="button" disabled={!chatConsentChecked} onClick={() => setChatConsentAccepted(true)} className="mt-3 rounded-lg bg-[#3F7652] px-3 py-2.5 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Start AI chat</button></div> : <><div className="mb-2 flex flex-wrap items-center gap-2">{["What should I record today?", "When might grooming be due?", "Help me prepare a vet question"].map((prompt) => <button key={prompt} type="button" onClick={() => setDraft(prompt)} className="rounded-full border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-1.5 text-[11px] font-semibold text-[#3F7652]">{prompt}</button>)}<button type="button" onClick={endChat} className="ml-auto text-xs font-semibold text-[#718174]">End chat</button></div><form onSubmit={(event) => { event.preventDefault(); void sendChat(); }} className="flex items-end gap-2 rounded-2xl border border-[#D8E8D9] bg-white p-2 focus-within:border-[#77A581] focus-within:ring-2 focus-within:ring-[#77A581]/15"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKey} rows={1} placeholder="Ask about your pet’s care…" className="max-h-28 min-h-10 flex-1 resize-y border-0 bg-transparent px-2 py-2 text-sm leading-5 text-[#3D5142] outline-none placeholder:text-[#94A295]" aria-label="Message Pet Companion" /><button type="button" onClick={() => { if (listening) { speechRef.current?.stop(); setListening(false); } else startVoice(); }} aria-label={listening ? "Stop voice input" : "Start voice input"} aria-pressed={listening} className={`flex size-10 shrink-0 items-center justify-center rounded-full ${listening ? "bg-[#DCEEDD] text-[#315B42]" : "bg-[#F2F8F2] text-[#3F7652]"}`}>{listening ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}</button><button type="submit" disabled={isSendingChat || !draft.trim()} aria-label="Send message" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#3F7652] text-white hover:bg-[#315F42] disabled:opacity-50">{isSendingChat ? <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Send className="size-4" aria-hidden="true" />}</button></form>{isSendingChat && <p role="status" className="mt-2 text-xs text-[#64866A]">Pet Companion is replying…</p>}{(voiceNotice || errorMessage) && <p role={errorMessage ? "alert" : "status"} className={`mt-2 text-xs ${errorMessage ? "text-[#9B4E35]" : "text-[#64866A]"}`}>{errorMessage || voiceNotice}</p>}<p className="mt-2 px-1 text-[10px] text-[#8B978C]">Messages aren’t saved to Care History. Shift + Enter for a new line.</p></>}
        </div>}

        {currentStep && scenario !== "chat" && <div className="border-t border-[#E8F0E8] bg-white px-3 py-3 sm:px-4">
          {currentStep.options?.length ? <div className="mb-2 flex flex-wrap gap-2" aria-label="Quick replies">{currentStep.options.map((option) => <button key={option} type="button" onClick={() => submitAnswer(option)} className="rounded-full border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-1.5 text-xs font-semibold text-[#3F7652] hover:bg-[#EEF6EE]">{option}</button>)}{currentStep.optional && <button type="button" onClick={() => submitAnswer("Skip")} className="rounded-full border border-[#E2EAE2] px-3 py-1.5 text-xs font-medium text-[#738175]">Skip</button>}</div> : null}
          {currentStep.kind === "date" && datePickerOpen ? <div className="mb-2 flex flex-wrap items-end gap-2"><label className="text-xs font-semibold text-[#58715D]">Date<input type="date" max={today()} value={pickedDate} onChange={(event) => setPickedDate(event.target.value)} className="mt-1 block rounded-lg border border-[#D8E8D9] px-3 py-2 text-sm font-normal text-[#3D5142]" /></label><button type="button" onClick={() => submitAnswer(pickedDate)} className="rounded-lg bg-[#3F7652] px-3 py-2.5 text-xs font-bold text-white">Use this date</button></div> : null}
          {currentStep.kind === "date" && !datePickerOpen && <div className="mb-2 flex gap-2"><button type="button" onClick={() => submitAnswer("Today")} className="rounded-full border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-1.5 text-xs font-semibold text-[#3F7652]">Today</button><button type="button" onClick={() => submitAnswer("Another date")} className="rounded-full border border-[#E2EAE2] px-3 py-1.5 text-xs font-semibold text-[#647565]">Another date…</button></div>}
          {currentStep.kind === "upload" && <div className="mb-2 space-y-2"><div className="flex items-center gap-2"><input ref={fileInputRef} type="file" accept={currentStep.accept} multiple={currentStep.multiple} capture={currentStep.id === "receipt" ? "environment" : undefined} className="sr-only" onChange={(event) => handleFileChange(event.target.files)} aria-label={currentStep.id === "receipt" ? "Attach a receipt photo" : "Attach clinic documents"} /><button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-[#F7FBF7] px-3 py-2 text-xs font-semibold text-[#3F7652]"><Camera className="size-4" aria-hidden="true" />{receipt && currentStep.id === "receipt" ? "Choose a different receipt" : currentStep.placeholder}</button>{currentStep.optional && !receipt && <button type="button" onClick={() => submitAnswer("Skip")} className="rounded-full border border-[#E2EAE2] px-3 py-1.5 text-xs font-medium text-[#738175]">Skip for now</button>}</div>{currentStep.id === "receipt" && receiptConsentOpen && receipt && <div className="rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-3"><p className="text-xs font-semibold text-[#315B42]">{receipt.name}</p><p className="mt-2 text-xs leading-5 text-[#66796A]">If you choose AI reading, this receipt photo will be sent to Mutopia’s configured AI service to identify the merchant, total, date and items. Review the extracted details before anything is saved. You can continue manually without sending it.</p>{previewMode && <p className="mt-2 text-xs text-[#805F20]">Local preview does not send photos to AI.</p>}{errorMessage && <p role="alert" className="mt-2 text-xs text-[#9B4E35]">{errorMessage}</p>}<div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={previewMode || isReadingReceipt} onClick={() => void scanReceiptWithAI()} className="rounded-lg bg-[#3F7652] px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{isReadingReceipt ? "Reading receipt…" : "Send photo for AI reading"}</button><button type="button" disabled={isReadingReceipt} onClick={() => { setReceiptConsentOpen(false); submitAnswer(`Attached ${receipt.name}`, [receipt.name]); }} className="rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-xs font-semibold text-[#3F7652] disabled:opacity-60">Continue manually</button></div></div>}</div>}
          {currentStep.kind !== "date" && currentStep.kind !== "upload" && <form onSubmit={sendDraft} className="flex items-end gap-2 rounded-2xl border border-[#D8E8D9] bg-white p-2 focus-within:border-[#77A581] focus-within:ring-2 focus-within:ring-[#77A581]/15"><textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleComposerKey} rows={1} placeholder={currentStep.placeholder ?? (currentStep.kind === "number" ? "Type an amount…" : "Reply to your companion…")} className="max-h-28 min-h-10 flex-1 resize-y border-0 bg-transparent px-2 py-2 text-sm leading-5 text-[#3D5142] outline-none placeholder:text-[#94A295]" aria-label={`Your reply to ${currentStep.field}`} /><button type="button" onClick={() => { if (listening) { speechRef.current?.stop(); setListening(false); } else startVoice(); }} aria-label={listening ? "Stop voice input" : "Start voice input"} aria-pressed={listening} className={`flex size-10 shrink-0 items-center justify-center rounded-full ${listening ? "bg-[#DCEEDD] text-[#315B42]" : "bg-[#F2F8F2] text-[#3F7652]"}`}>{listening ? <MicOff className="size-4" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}</button><button type="submit" aria-label="Send reply" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#3F7652] text-white hover:bg-[#315F42]"><Send className="size-4" aria-hidden="true" /></button></form>}
          {currentStep.optional && currentStep.kind !== "upload" && <button type="button" onClick={() => submitAnswer("Skip")} className="mt-2 px-2 text-xs font-medium text-[#738175]">Skip this question</button>}
          {(voiceNotice || errorMessage) && <p role={errorMessage ? "alert" : "status"} className={`mt-2 text-xs ${errorMessage ? "text-[#9B4E35]" : "text-[#64866A]"}`}>{errorMessage || voiceNotice}</p>}
          <p className="mt-2 px-1 text-[10px] text-[#8B978C]">A guided conversation, not a form · Shift + Enter for a new line</p>
        </div>}
      </section>

      {previewMode && <aside className="hidden lg:block"><div className="sticky top-4"><FlowGuide scenario={scenario} petName={pet.name} pets={pets} currentStepId={currentStepId} answers={answers} previewMode={previewMode} /></div></aside>}
      {!previewMode && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E1EAE1] bg-white px-4 py-3"><p className="flex items-center gap-2 text-xs leading-5 text-[#687B6C]"><ClipboardList className="size-4 shrink-0 text-[#5F8A67]" aria-hidden="true" />{todayCheckIn === "saved" ? "Today’s check-in is already saved." : todayCheckIn === "missing" ? "No check-in has been saved today yet." : "Your care notes and visit summaries stay in Care History."}</p><Link to="/account/notifications" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#3F7652]">Updates & reminders<ArrowRight className="size-4" aria-hidden="true" /></Link></div>}
    </div>
  );
}
