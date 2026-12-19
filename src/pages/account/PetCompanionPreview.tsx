import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ClipboardList,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import "./PetCompanionPreview.css";

type PetKey = "mochi" | "boba";

interface PetProfile {
  key: PetKey;
  name: string;
  breed: string;
  age: string;
  avatar?: string;
}

interface CapturedField {
  status: string;
  note?: string;
}

interface CapturedDaily {
  appetite: CapturedField | null;
  stool: CapturedField | null;
  mood: CapturedField | null;
  activity: CapturedField | null;
  water: string | null;
  medication: string | null;
  extra: string | null;
}

interface SpendingDraft {
  item: string;
  amount: string;
  category: string;
}

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  file?: string;
  capturedTags?: string[];
  medicalBadge?: boolean;
  bookingCta?: boolean;
}

interface QuickReply {
  id: string;
  label: string;
  onSelect: () => void;
}

interface HistoryEntry {
  id: string;
  dateLabel: string;
  badge: string;
  badgeTone: "green" | "orange";
  summary: string;
  highlight?: boolean;
}

interface SpendingHistoryEntry {
  id: string;
  label: string;
  amount: string;
  highlight?: boolean;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const PETS: Record<PetKey, PetProfile> = {
  mochi: {
    key: "mochi",
    name: "Mochi",
    breed: "Samoyed",
    age: "3 yrs",
    avatar: "/images/hero-dog.webp",
  },
  boba: {
    key: "boba",
    name: "Boba",
    breed: "Ragdoll",
    age: "2 yrs",
  },
};

const INITIAL_HISTORY: HistoryEntry[] = [
  {
    id: "hist-1",
    dateLabel: "Yesterday",
    badge: "All normal",
    badgeTone: "green",
    summary: "Appetite normal · Stool normal · 35m park walk",
  },
  {
    id: "hist-2",
    dateLabel: "Dec 14",
    badge: "Grooming",
    badgeTone: "orange",
    summary: "At-Your-Door De-shedding · Dry coat noted",
  },
];

const INITIAL_SPENDING: SpendingHistoryEntry[] = [
  {
    id: "exp-1",
    label: "Oatmeal Shampoo · Supplies",
    amount: "$24.00",
  },
];

const DEFAULT_GOALS = [
  { id: "daily_routine", label: "Daily routine", selected: true },
  { id: "activity", label: "Activity", selected: true },
  { id: "coat_care", label: "Coat care", selected: true },
  { id: "appetite_feeding", label: "Appetite & feeding", selected: false },
  { id: "pet_spending", label: "Pet spending", selected: false },
  { id: "vet_follow_up", label: "Vet follow-up", selected: false },
];

const EMPTY_CAPTURED: CapturedDaily = {
  appetite: null,
  stool: null,
  mood: null,
  activity: null,
  water: null,
  medication: null,
  extra: null,
};

function localTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export default function PetCompanionPreview() {
  const navigate = useNavigate();

  const [petKey, setPetKey] = useState<PetKey>("mochi");
  const [petMenuOpen, setPetMenuOpen] = useState(false);
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<"free" | "checkin">("free");
  const [checkinStep, setCheckinStep] = useState(0);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [inputText, setInputText] = useState("");
  const [pendingFile, setPendingFile] = useState<string | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);

  const [captured, setCaptured] = useState<CapturedDaily>(EMPTY_CAPTURED);
  const [recordDate, setRecordDate] = useState<string>(localTodayIso);
  const [todaySaved, setTodaySaved] = useState(false);
  const [spendingDraft, setSpendingDraft] = useState<SpendingDraft | null>(null);
  const [spendingSaved, setSpendingSaved] = useState(false);
  const [medicalDraft, setMedicalDraft] = useState<string | null>(null);

  const [trayExpanded, setTrayExpanded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedBannerSummary, setSavedBannerSummary] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>(INITIAL_HISTORY);
  const [spendingHistory, setSpendingHistory] = useState<SpendingHistoryEntry[]>(INITIAL_SPENDING);
  const [focusGoals, setFocusGoals] = useState(DEFAULT_GOALS);

  const stageScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceFallbackTimerRef = useRef<number | null>(null);
  const msgCounterRef = useRef(1);

  const activePet = PETS[petKey];
  const petName = activePet.name;

  const dailyCount = (["appetite", "stool", "mood", "activity", "water", "medication", "extra"] as const).filter((k) =>
    Boolean(captured[k]),
  ).length;
  const totalCapturedCount = dailyCount + (spendingDraft ? 1 : 0) + (medicalDraft ? 1 : 0);

  useEffect(() => {
    const el = stageScrollRef.current;
    if (el && started) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, savedBannerSummary, started]);

  useEffect(() => {
    const closeMenus = () => {
      setPetMenuOpen(false);
      setAttachMenuOpen(false);
    };
    document.addEventListener("click", closeMenus);
    return () => {
      document.removeEventListener("click", closeMenus);
      speechRef.current?.stop();
      if (voiceFallbackTimerRef.current) window.clearTimeout(voiceFallbackTimerRef.current);
    };
  }, []);

  const appendMessage = (msg: Omit<ChatMessage, "id">) => {
    const id = msgCounterRef.current++;
    setMessages((prev) => [...prev, { ...msg, id }]);
  };

  const resetSession = (nextPet?: PetKey) => {
    const targetPet = nextPet ?? petKey;
    if (nextPet) setPetKey(nextPet);
    setStarted(false);
    setMode("free");
    setCheckinStep(0);
    setMessages([]);
    setQuickReplies([]);
    setInputText("");
    setPendingFile(null);
    setAttachMenuOpen(false);
    setListening(false);
    speechRef.current?.stop();
    if (voiceFallbackTimerRef.current) window.clearTimeout(voiceFallbackTimerRef.current);
    setCaptured(EMPTY_CAPTURED);
    setRecordDate(localTodayIso());
    setTodaySaved(false);
    setSpendingDraft(null);
    setSpendingSaved(false);
    setMedicalDraft(null);
    setTrayExpanded(false);
    setDrawerOpen(false);
    setHistoryOpen(false);
    setSavedBannerSummary(null);
    if (nextPet && targetPet !== petKey) {
      setHistoryItems(INITIAL_HISTORY);
      setSpendingHistory(INITIAL_SPENDING);
    }
  };

  const saveCapturedRecords = (
    overrideCaptured?: CapturedDaily,
    overrideSpending?: SpendingDraft | null,
  ) => {
    const daily = overrideCaptured ?? captured;
    const spend = overrideSpending !== undefined ? overrideSpending : spendingDraft;
    const summaryParts: string[] = [];

    const hasDaily = (["appetite", "stool", "mood", "activity", "water", "medication", "extra"] as const).some((k) =>
      Boolean(daily[k]),
    );

    if (hasDaily && !todaySaved) {
      setTodaySaved(true);
      if (daily.appetite) summaryParts.push(`Appetite: ${daily.appetite.status}`);
      if (daily.stool) summaryParts.push(`Stool: ${daily.stool.status}`);
      if (daily.mood) summaryParts.push(`Mood: ${daily.mood.status}`);
      if (daily.activity) summaryParts.push(`Activity: ${daily.activity.status}`);
      if (daily.water) summaryParts.push(`Water: ${daily.water}`);
      if (daily.medication) summaryParts.push(`Medication: ${daily.medication}`);
      if (daily.extra) summaryParts.push(`Note: ${daily.extra}`);

      const isToday = recordDate === localTodayIso();
      setHistoryItems((prev) => [
        {
          id: `saved-${Date.now()}`,
          dateLabel: isToday ? "Today (Just saved)" : `${recordDate} (Just saved)`,
          badge: "✓ Logged",
          badgeTone: "green",
          summary: summaryParts.join(" · "),
          highlight: true,
        },
        ...prev,
      ]);
    }

    if (spend && !spendingSaved) {
      setSpendingSaved(true);
      summaryParts.push(`Expense: ${spend.item} ($${spend.amount} CAD)`);
      setSpendingHistory((prev) => [
        {
          id: `exp-${Date.now()}`,
          label: `${spend.item} · Today`,
          amount: `$${spend.amount}`,
          highlight: true,
        },
        ...prev,
      ]);
    }

    setTrayExpanded(false);
    setQuickReplies([]);
    setSavedBannerSummary(summaryParts.join(" · ") || `Saved today’s update for ${petName}.`);
  };

  const startGuidedCheckin = () => {
    setStarted(true);
    setMode("checkin");
    setCheckinStep(1);
    setSavedBannerSummary(null);
    appendMessage({
      role: "assistant",
      text: `Let’s do a quick check-in for ${petName}. I’ll ask one thing at a time.\n\nFirst, how has ${petName}’s appetite been today?`,
    });
    setQuickReplies([
      { id: "qr-app-normal", label: "Eating normally", onSelect: () => handleCheckinReply("Eating normally", 1, captured) },
      { id: "qr-app-changed", label: "Ate less / changed", onSelect: () => handleCheckinReply("Ate less / changed", 1, captured) },
    ]);
  };

  const handleCheckinReply = (answer: string, stepOverride?: number, currentCaptured?: CapturedDaily) => {
    const activeStep = stepOverride ?? checkinStep;
    const baseCaptured = currentCaptured ?? captured;
    const lower = answer.toLowerCase();

    appendMessage({ role: "user", text: answer });

    if (activeStep === 1) {
      const changed = lower.includes("less") || lower.includes("change") || lower.includes("skip") || lower.includes("not");
      const nextAppetite: CapturedField = changed ? { status: "Changed", note: answer } : { status: "Normal" };
      const nextCaptured: CapturedDaily = { ...baseCaptured, appetite: nextAppetite };
      setCaptured(nextCaptured);
      setTodaySaved(false);
      setCheckinStep(2);

      appendMessage({
        role: "assistant",
        text: `Got it. How about ${petName}’s stool today?`,
        capturedTags: [`Appetite: ${nextAppetite.status}`],
      });
      setQuickReplies([
        { id: "qr-stool-normal", label: "Normal", onSelect: () => handleCheckinReply("Normal", 2, nextCaptured) },
        { id: "qr-stool-soft", label: "Softer / changed", onSelect: () => handleCheckinReply("Softer / changed", 2, nextCaptured) },
        { id: "qr-stool-skip", label: "Skip", onSelect: () => handleCheckinReply("Skip", 2, nextCaptured) },
      ]);
      return;
    }

    if (activeStep === 2) {
      let nextCaptured = baseCaptured;
      const tags: string[] = [];
      if (lower !== "skip") {
        const changed = lower.includes("soft") || lower.includes("change") || lower.includes("loose");
        const nextStool: CapturedField = changed ? { status: "Changed", note: answer } : { status: "Normal" };
        nextCaptured = { ...baseCaptured, stool: nextStool };
        setCaptured(nextCaptured);
        setTodaySaved(false);
        tags.push(`Stool: ${nextStool.status}`);
      }
      setCheckinStep(3);
      appendMessage({
        role: "assistant",
        text: `And how are ${petName}’s mood and activity today?`,
        capturedTags: tags.length ? tags : undefined,
      });
      setQuickReplies([
        { id: "qr-mood-good", label: "Happy & walked / played", onSelect: () => handleCheckinReply("Happy & walked / played", 3, nextCaptured) },
        { id: "qr-mood-low", label: "Quieter / less active", onSelect: () => handleCheckinReply("Quieter / less active", 3, nextCaptured) },
      ]);
      return;
    }

    if (activeStep === 3) {
      const low = lower.includes("quiet") || lower.includes("less") || lower.includes("tired");
      const nextMood: CapturedField = low ? { status: "Different", note: answer } : { status: "Good" };
      const nextActivity: CapturedField = low ? { status: "Less active" } : { status: "Walked / played" };
      const nextCaptured: CapturedDaily = { ...baseCaptured, mood: nextMood, activity: nextActivity };
      setCaptured(nextCaptured);
      setTodaySaved(false);
      setMode("free");
      setCheckinStep(0);
      setTrayExpanded(true);

      appendMessage({
        role: "assistant",
        text: `All set! I’ve organized today’s note for ${petName} in the tray below. Review it anytime and tap Save when it looks right.`,
        capturedTags: [`Mood: ${nextMood.status}`, `Activity: ${nextActivity.status}`],
      });
      setQuickReplies([
        { id: "qr-save-now", label: `Save to ${petName}’s record`, onSelect: () => saveCapturedRecords(nextCaptured) },
        {
          id: "qr-add-more",
          label: "Add another detail",
          onSelect: () => {
            setQuickReplies([]);
            inputRef.current?.focus();
          },
        },
      ]);
    }
  };

  const handleFreeInput = (rawText: string, attachedFile: string | null = null) => {
    const text = rawText.trim();
    if (!text && !attachedFile) return;

    setStarted(true);
    setSavedBannerSummary(null);

    if (mode === "checkin" && checkinStep > 0 && !attachedFile) {
      handleCheckinReply(text);
      return;
    }

    const displayMessage = text || `Attached ${attachedFile}`;
    appendMessage({ role: "user", text: displayMessage, file: attachedFile ?? undefined });

    const lower = displayMessage.toLowerCase();

    // 1. Receipt or spending detection
    const priceMatch = displayMessage.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
    if (
      attachedFile
      || lower.includes("bought")
      || lower.includes("spent")
      || lower.includes("$")
      || lower.includes("kibble")
      || (lower.includes("food") && Boolean(priceMatch))
    ) {
      const amount = priceMatch ? Number(priceMatch[1]).toFixed(2) : "58.00";
      const item = attachedFile
        ? "Salmon Kibble (from receipt)"
        : lower.includes("kibble")
          ? "Salmon kibble"
          : "Pet purchase";
      const nextSpend: SpendingDraft = { item, amount, category: "Food & treats" };
      setSpendingDraft(nextSpend);
      setSpendingSaved(false);
      setTrayExpanded(true);

      appendMessage({
        role: "assistant",
        text: `Got it — I pulled out ${item} ($${amount} CAD) under Food & treats for ${petName}. It’s waiting in your captured tray below whenever you want to save it.\n\nWant to log how ${petName} is doing today too?`,
        capturedTags: [`Expense: $${amount} CAD`],
      });
      setQuickReplies([
        { id: "qr-save-exp", label: "Save expense", onSelect: () => saveCapturedRecords(undefined, nextSpend) },
        { id: "qr-also-daily", label: "Also start today’s check-in", onSelect: startGuidedCheckin },
      ]);
      return;
    }

    // 2. Medical / Vet detection (Explicitly draft-only, no backend persistence yet)
    if (
      lower.includes("vet")
      || lower.includes("clinic")
      || lower.includes("vaccine")
      || lower.includes("medicine")
      || lower.includes("doctor")
      || lower.includes("医院")
    ) {
      setMedicalDraft(`Vet update: "${displayMessage}"`);
      setTrayExpanded(true);
      appendMessage({
        role: "assistant",
        text: `Thanks for sharing that about ${petName}’s vet visit. I’ve organized it as a reference draft below so you don’t lose the details.\n\nNote: Permanent medical record storage isn’t connected yet, so this stays as a draft for now — would you also like to log how ${petName}’s appetite or energy looks today?`,
        medicalBadge: true,
      });
      setQuickReplies([
        { id: "qr-med-daily", label: "Log today’s appetite & mood", onSelect: startGuidedCheckin },
        {
          id: "qr-med-ask",
          label: "Ask a care follow-up",
          onSelect: () => {
            setQuickReplies([]);
            inputRef.current?.focus();
          },
        },
      ]);
      return;
    }

    // 3. Grooming question (On-demand handoff to /booking)
    if (
      lower.includes("groom")
      || lower.includes("bath")
      || lower.includes("brush")
      || lower.includes("shed")
      || lower.includes("洗护")
    ) {
      appendMessage({
        role: "assistant",
        text: `${petName}’s last grooming was 5 days ago (de-shedding tidy). For a double coat, a 10-minute undercoat brush twice a week keeps shedding down, and a full session every 4–6 weeks works well.\n\nWould you like to book At-Your-Door Grooming or note anything about ${petName}’s coat today?`,
        bookingCta: true,
      });
      setQuickReplies([
        {
          id: "qr-coat-dry",
          label: "Note dry / itchy coat today",
          onSelect: () => handleFreeInput(`${petName}’s coat feels a bit dry and itchy today`),
        },
        { id: "qr-groom-checkin", label: "Start today’s check-in", onSelect: startGuidedCheckin },
      ]);
      return;
    }

    // 4. General Q&A + Live Auto-Extraction into Today's Check-in Record
    const nextCaptured: CapturedDaily = { ...captured };
    const tags: string[] = [];

    if (
      lower.includes("breakfast")
      || lower.includes("skip")
      || lower.includes("ate")
      || lower.includes("eat")
      || lower.includes("appetite")
    ) {
      nextCaptured.appetite = { status: "Changed", note: "Skipped breakfast / ate less" };
      tags.push("Appetite: Changed");
    }
    if (
      lower.includes("tired")
      || lower.includes("sleep")
      || lower.includes("quiet")
      || lower.includes("lethargic")
      || lower.includes("low energy")
    ) {
      nextCaptured.mood = { status: "Different", note: "Seems tired / low energy" };
      tags.push("Mood: Low energy");
    }
    if (lower.includes("walk") || lower.includes("park") || lower.includes("play")) {
      nextCaptured.activity = { status: "Walked / played", note: displayMessage };
      tags.push("Activity: Walked / played");
    }
    if (lower.includes("water") || lower.includes("drink") || lower.includes("thirst") || lower.includes("喝水")) {
      nextCaptured.water = displayMessage;
      tags.push("Water note");
    }
    if (lower.includes("pill") || lower.includes("dose") || lower.includes("heartworm") || lower.includes("meds") || lower.includes("吃药")) {
      nextCaptured.medication = displayMessage;
      tags.push("Medication note");
    }
    if (lower.includes("itch") || lower.includes("dry") || lower.includes("scratch")) {
      nextCaptured.extra = "Coat feels dry / itchy";
      tags.push("Coat note");
    } else if (tags.length === 0) {
      nextCaptured.extra = displayMessage;
      tags.push("Daily note captured");
    }

    setCaptured(nextCaptured);
    setTodaySaved(false);

    if (lower.includes("breakfast") || lower.includes("tired")) {
      appendMessage({
        role: "assistant",
        text: `Skipping one meal with lower energy can sometimes happen from mild stomach upset, warm weather, or an extra active day yesterday — keep fresh water nearby and watch for vomiting, diarrhea, or lasting lethargy (if those appear, check in with your vet).\n\nI’ve already captured ${petName}’s appetite and energy in today’s tray below. Quick follow-up: has ${petName} been drinking water and having normal stool today?`,
        capturedTags: tags,
      });
      setQuickReplies([
        {
          id: "qr-water-normal",
          label: "Water & stool look normal",
          onSelect: () => {
            appendMessage({ role: "user", text: "Water & stool look normal" });
            const updated: CapturedDaily = { ...nextCaptured, stool: { status: "Normal" } };
            setCaptured(updated);
            setTodaySaved(false);
            setTrayExpanded(true);
            appendMessage({
              role: "assistant",
              text: `Good to hear water and stool look normal! I added that to today’s note for ${petName}. Ready to save it?`,
              capturedTags: ["Stool: Normal"],
            });
            setQuickReplies([
              { id: "qr-save-1", label: `Save to ${petName}’s record`, onSelect: () => saveCapturedRecords(updated) },
              { id: "qr-keep-chat", label: "Keep chatting", onSelect: () => setQuickReplies([]) },
            ]);
          },
        },
        {
          id: "qr-stool-softer",
          label: "Stool looked softer too",
          onSelect: () => {
            appendMessage({ role: "user", text: "Stool looked softer too" });
            const updated: CapturedDaily = { ...nextCaptured, stool: { status: "Changed", note: "Softer stool" } };
            setCaptured(updated);
            setTodaySaved(false);
            setTrayExpanded(true);
            appendMessage({
              role: "assistant",
              text: `Noted — softer stool alongside skipped breakfast is worth keeping an eye on over the next 12–24 hours, and offering bland meals if your vet recommends it. Ready to save today’s observations?`,
              capturedTags: ["Stool: Changed"],
            });
            setQuickReplies([
              { id: "qr-save-2", label: `Save to ${petName}’s record`, onSelect: () => saveCapturedRecords(updated) },
            ]);
          },
        },
      ]);
      return;
    }

    appendMessage({
      role: "assistant",
      text: `Thanks for letting me know about ${petName}. I’ve captured this note in today’s record tray below so you can save it anytime.\n\nAnything else you noticed today, or want to run a 30-second check-in?`,
      capturedTags: tags,
    });
    setQuickReplies([
      { id: "qr-save-free", label: `Save to ${petName}’s record`, onSelect: () => saveCapturedRecords(nextCaptured) },
      { id: "qr-finish-checkin", label: "Finish remaining check-in questions", onSelect: startGuidedCheckin },
    ]);
  };

  const submitComposer = () => {
    const val = inputText.trim();
    if (!val && !pendingFile) return;
    const file = pendingFile;
    setInputText("");
    setPendingFile(null);
    handleFreeInput(val || `Attached ${file}`, file);
  };

  const toggleVoice = () => {
    if (listening) {
      speechRef.current?.stop();
      if (voiceFallbackTimerRef.current) window.clearTimeout(voiceFallbackTimerRef.current);
      setListening(false);
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.lang = "en-CA";
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onresult = (event) => {
          const spoken = event.results?.[0]?.[0]?.transcript?.trim();
          if (spoken) {
            setInputText((prev) => (prev ? `${prev} ${spoken}` : spoken));
            inputRef.current?.focus();
          }
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        speechRef.current = rec;
        setListening(true);
        rec.start();
        return;
      } catch {
        setListening(false);
      }
    }

    // Graceful preview simulation if browser lacks SpeechRecognition
    setListening(true);
    voiceFallbackTimerRef.current = window.setTimeout(() => {
      setListening(false);
      setInputText(`${petName} skipped breakfast and seems a bit tired today`);
      inputRef.current?.focus();
    }, 1200);
  };

  const removeCapturedField = (field: keyof CapturedDaily | "spending" | "medical") => {
    if (field === "spending") {
      setSpendingDraft(null);
      setSpendingSaved(false);
      return;
    }
    if (field === "medical") {
      setMedicalDraft(null);
      return;
    }
    setCaptured((prev) => ({ ...prev, [field]: null }));
    setTodaySaved(false);
  };

  const dailyFieldRows: Array<{ key: keyof CapturedDaily; label: string; text: string; isAlert: boolean }> = (
    [
      ["appetite", "Appetite"],
      ["stool", "Stool"],
      ["mood", "Mood & Energy"],
      ["activity", "Activity"],
      ["water", "Water"],
      ["medication", "Medication"],
      ["extra", "Note"],
    ] as const
  )
    .filter(([key]) => Boolean(captured[key]))
    .map(([key, label]) => {
      const val = captured[key];
      if (typeof val === "string") {
        return { key, label, text: val, isAlert: false };
      }
      const fieldVal = val as CapturedField;
      return {
        key,
        label,
        text: fieldVal.note ? `${fieldVal.status} — ${fieldVal.note}` : fieldVal.status,
        isAlert: ["Changed", "Different", "Less active"].includes(fieldVal.status),
      };
    });

  const hasSavable = (dailyCount > 0 && !todaySaved) || (Boolean(spendingDraft) && !spendingSaved);
  const allSavableDone = (dailyCount === 0 || todaySaved) && (!spendingDraft || spendingSaved);

  const capturedParts: string[] = [];
  if (dailyCount > 0) capturedParts.push(`${dailyCount} daily ${dailyCount === 1 ? "detail" : "details"}`);
  if (spendingDraft) capturedParts.push("1 expense");
  if (medicalDraft) capturedParts.push("1 medical draft");

  const composerElement = (
    <div className="w-full">
      <div className="pcp-composer-shell rounded-[26px] p-2.5 sm:p-3 relative">
        {pendingFile && (
          <div className="mb-2 px-2 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] text-xs font-medium text-[#587538]">
              <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{pendingFile}</span>
              <button
                type="button"
                onClick={() => setPendingFile(null)}
                className="ml-1 text-[#8B6357] hover:text-[#352D2A] cursor-pointer"
                aria-label="Remove attachment"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </span>
          </div>
        )}

        <textarea
          ref={inputRef}
          rows={started ? 1 : 2}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submitComposer();
            }
          }}
          placeholder={
            started
              ? `Reply or ask anything about ${petName}…`
              : `Ask anything about ${petName}, or tell me how today is going…`
          }
          aria-label={`Message Pet Companion about ${petName}`}
          className="w-full max-h-32 resize-none border-0 bg-transparent px-2.5 pt-1 pb-2 text-sm text-[#352D2A] placeholder:text-[#9D8B83] focus:outline-none leading-relaxed"
        />

        <div className="flex items-center justify-between gap-2 px-1 pt-1">
          <div className="flex items-center gap-1.5 relative">
            {/* Secondary Photo / File Attachment Entry (+) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAttachMenuOpen((prev) => !prev);
              }}
              className="w-9 h-9 rounded-full hover:bg-[#FAF7F4] border border-transparent hover:border-[#DECFC7] text-[#8B6357] flex items-center justify-center transition-colors cursor-pointer"
              title="Add photo, receipt, or file"
              aria-label="Add photo, receipt, or file"
              aria-expanded={attachMenuOpen}
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
            </button>

            {attachMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 bottom-11 w-64 rounded-2xl bg-white border border-[#DECFC7] shadow-xl p-1.5 z-50"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setPendingFile(file.name);
                    setAttachMenuOpen(false);
                    inputRef.current?.focus();
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-xl hover:bg-[#FAF7F4] text-left flex items-center gap-2.5 text-xs text-[#352D2A] cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#8B6357] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Photo or receipt</div>
                    <div className="text-[11px] text-[#8B6357]">Secondary entry · extracts total</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingFile("pet_smart_receipt.jpg");
                    setInputText(`Logged receipt for ${petName}’s salmon kibble ($58.00)`);
                    setAttachMenuOpen(false);
                    inputRef.current?.focus();
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-[#F1F6EB] text-left flex items-center gap-2.5 text-xs text-[#587538] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#587538] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Try sample receipt photo</div>
                    <div className="text-[11px] text-[#6B854E]">Preview expense extraction</div>
                  </div>
                </button>
              </div>
            )}

            {/* Voice Input inside Composer Bar */}
            <button
              type="button"
              onClick={toggleVoice}
              aria-pressed={listening}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                listening
                  ? "pcp-pulse-mic bg-[#F1F6EB] border-[#587538] text-[#587538]"
                  : "bg-[#FAF7F4] hover:bg-[#F1F6EB] border-[#E5D9D2] text-[#6B5850] hover:text-[#587538]"
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
              <span>{listening ? "Listening…" : "Voice"}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={submitComposer}
            disabled={!inputText.trim() && !pendingFile}
            aria-label="Send message"
            className="w-9 h-9 rounded-full bg-[#587538] hover:bg-[#47602C] disabled:opacity-40 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="pet-companion-preview h-[100dvh] flex flex-col overflow-hidden">
      {/* MINIMAL STICKY HEADER (Ultra-clean 3-item layout on mobile: logo icon | pet pill | Record button) */}
      <header className="sticky top-0 z-30 bg-[#FAF7F4]/95 backdrop-blur-md border-b border-[#DECFC7]/75 px-3.5 sm:px-6 h-14 sm:h-[60px] flex items-center justify-between gap-2 sm:gap-3 shrink-0">
        {/* Left: Compact logo icon on mobile; full brand + preview badge on sm+/md+ */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/" aria-label="Mutopia pet home" className="flex items-center gap-2 shrink-0 p-1 -ml-1 rounded-full">
            <img src="/images/logo-2.png" alt="Mutopia" className="w-7 h-7 object-contain" />
            <span className="hidden sm:inline pcp-brand-font font-bold text-lg tracking-tight text-[#8B6357]">
              Mutopia pet
            </span>
          </Link>
          <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full bg-[#F5EFEA] border border-[#DECFC7] text-[11px] font-medium text-[#8B6357]">
            Preview · Sample data
          </span>
        </div>

        {/* Center: Active Pet + Live Today Status Pill */}
        <div className="relative">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPetMenuOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-2.5 sm:pr-3 py-1 rounded-full bg-white border border-[#DECFC7] hover:border-[#94B46E] shadow-xs transition-all cursor-pointer"
          >
            {activePet.avatar ? (
              <img
                src={activePet.avatar}
                alt={petName}
                className="w-6 h-6 rounded-full object-cover bg-[#F1F6EB] border border-[#D4E2C3]"
              />
            ) : (
              <span className="w-6 h-6 rounded-full bg-[#F5EFEA] text-[#8B6357] flex items-center justify-center text-xs font-bold">
                {petName[0]}
              </span>
            )}
            <span className="pcp-brand-font text-xs font-bold text-[#352D2A]">{petName}</span>
            <span
              className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                todaySaved
                  ? "bg-[#F1F6EB] text-[#587538] border border-[#D4E2C3] font-semibold"
                  : dailyCount > 0
                    ? "bg-[#F1F6EB] text-[#587538]"
                    : "bg-[#F5EFEA] text-[#8B6357]"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  todaySaved ? "bg-[#587538]" : dailyCount > 0 ? "bg-[#94B46E]" : "bg-[#C49A8A]"
                }`}
              />
              <span>
                {todaySaved
                  ? "Logged today ✓"
                  : dailyCount > 0
                    ? `${dailyCount} captured · unsaved`
                    : "Not logged today"}
              </span>
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8B6357]" aria-hidden="true" />
          </button>

          {petMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute left-1/2 -translate-x-1/2 mt-2 w-56 rounded-2xl bg-white border border-[#DECFC7] shadow-lg p-1.5 z-40"
            >
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8B6357]">
                Switch pet
              </div>
              {(Object.values(PETS) as PetProfile[]).map((pet) => {
                const selected = pet.key === petKey;
                return (
                  <button
                    key={pet.key}
                    type="button"
                    onClick={() => {
                      setPetMenuOpen(false);
                      resetSession(pet.key);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left cursor-pointer mt-0.5 ${
                      selected ? "bg-[#F1F6EB]" : "hover:bg-[#FAF7F4]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {pet.avatar ? (
                        <img src={pet.avatar} alt={pet.name} className="w-7 h-7 rounded-full object-cover bg-[#E6EEDB]" />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-[#F5EFEA] text-[#8B6357] flex items-center justify-center text-xs font-bold">
                          {pet.name[0]}
                        </span>
                      )}
                      <div>
                        <div className="text-xs font-semibold text-[#352D2A]">{pet.name}</div>
                        <div className="text-[11px] text-[#7B665D]">
                          {pet.breed} · {pet.age}
                        </div>
                      </div>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-[#587538]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Single Record button on mobile; Reset + Record on sm+ */}
        <div className="flex items-center gap-2 shrink-0">
          {started && (
            <button
              type="button"
              onClick={() => resetSession()}
              title="Start fresh preview"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-[#DECFC7] hover:border-[#8B6357] text-xs font-medium text-[#8B6357] hover:text-[#352D2A] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label="Open pet record and history"
            className="inline-flex items-center justify-center gap-1.5 h-9 min-w-9 px-2.5 sm:px-3 rounded-full bg-white border border-[#DECFC7] hover:border-[#587538] text-xs font-semibold text-[#352D2A] transition-all cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 text-[#587538]" aria-hidden="true" />
            <span className="hidden sm:inline">Record</span>
            {totalCapturedCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#587538] text-white text-[11px] font-bold inline-flex items-center justify-center">
                {totalCapturedCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* MAIN BODY: SINGLE-FOCUS STAGE + COLLAPSIBLE RECORD DRAWER */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          <div ref={stageScrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6">
            {!started ? (
              /* WELCOME VIEW (ChatGPT / Gemini Single-Focus Entry) */
              <div className="max-w-[680px] mx-auto min-h-full flex flex-col justify-center py-8 sm:py-12">
                <div className="text-center mb-7">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] mb-4 shadow-xs overflow-hidden">
                    {activePet.avatar ? (
                      <img src={activePet.avatar} alt={petName} className="w-12 h-12 object-contain" />
                    ) : (
                      <span className="pcp-brand-font text-lg font-bold text-[#587538]">{petName[0]}</span>
                    )}
                  </div>

                  <div className="sm:hidden mb-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#F5EFEA] text-[#8B6357]">
                      <span className={`w-1.5 h-1.5 rounded-full ${todaySaved ? "bg-[#587538]" : "bg-[#C49A8A]"}`} />
                      <span>{todaySaved ? "Logged today ✓" : "Today’s record not logged yet"}</span>
                    </span>
                  </div>

                  <h1 className="pcp-brand-font text-2xl sm:text-[32px] font-bold text-[#352D2A] leading-tight">
                    How is {petName} doing today?
                  </h1>
                  <p className="mt-2.5 text-xs sm:text-sm text-[#7B665D] max-w-[520px] mx-auto leading-relaxed">
                    Ask anything about <span className="font-semibold text-[#352D2A]">{petName}</span>, or tell me how
                    today is going — I’ll ask one thing at a time and organize key details into your record.
                  </p>
                </div>

                {/* PRIMARY FOCUS: FREE-CHAT COMPOSER */}
                {composerElement}

                {/* ONE PROMINENT PRIMARY CTA + LIGHTWEIGHT NATURAL STARTERS */}
                <div className="mt-5 flex flex-col items-center gap-4">
                  <button
                    type="button"
                    onClick={startGuidedCheckin}
                    className="pcp-btn-primary w-full sm:w-auto px-7 h-[48px] rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#D4E2C3]" aria-hidden="true" />
                    <span>
                      {todaySaved
                        ? "Add another note for today"
                        : dailyCount > 0
                          ? "Continue today’s check-in"
                          : "Start today’s check-in"}
                    </span>
                  </button>

                  <div className="w-full pt-1">
                    <p className="text-center text-xs text-[#8B6357] mb-2.5">Or start with a question or quick note:</p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleFreeInput(`${petName} skipped breakfast this morning and seems tired — should I worry?`)
                        }
                        className="pcp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>💬</span>
                        <span>“{petName} skipped breakfast &amp; seems tired”</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFreeInput(`Bought $58 salmon kibble for ${petName} today`)}
                        className="pcp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>🧾</span>
                        <span>“Bought $58 salmon kibble today”</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFreeInput(`When is ${petName}’s next grooming due?`)}
                        className="pcp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>✂️</span>
                        <span>“When is {petName}’s next grooming?”</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleFreeInput(
                            `We just got back from the vet for ${petName}’s annual check-up — doctor recommended omega-3`,
                          )
                        }
                        className="pcp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>🩺</span>
                        <span>“Just got back from the vet”</span>
                      </button>
                    </div>
                  </div>
                </div>

                <p className="mt-8 text-center text-[11px] text-[#9D8B83]">
                  Sample preview ·{" "}
                  <Link to="/preview/care-history" className="underline hover:text-[#587538]">
                    Care History
                  </Link>{" "}
                  ·{" "}
                  <Link to="/" className="underline hover:text-[#587538]">
                    Back to home
                  </Link>
                </p>
              </div>
            ) : (
              /* ACTIVE CONVERSATION THREAD */
              <div className="max-w-[700px] mx-auto py-6 pb-8 space-y-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`pcp-msg-enter flex items-start gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    {m.role === "assistant" ? (
                      <>
                        <span className="w-8 h-8 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538] flex items-center justify-center shrink-0 mt-0.5">
                          <Sparkles className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="max-w-[85%] sm:max-w-[80%] space-y-1.5">
                          <div className="rounded-2xl rounded-tl-sm bg-white border border-[#E7DCD5] px-4 py-3 text-sm text-[#352D2A] leading-relaxed shadow-2xs whitespace-pre-line">
                            {m.text}
                          </div>
                          {m.capturedTags && m.capturedTags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pl-1">
                              <span className="text-[11px] font-semibold text-[#587538]">✓ Captured:</span>
                              {m.capturedTags.map((tag) => (
                                <span
                                  key={tag}
                                  className="text-[11px] px-2 py-0.5 rounded-full bg-[#F1F6EB] text-[#587538] border border-[#D4E2C3]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                          {m.medicalBadge && (
                            <div className="inline-flex items-center gap-1.5 pl-1 text-[11px] text-[#9A630F]">
                              <span className="px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#F3D78B] font-semibold">
                                Draft only · Medical saving coming soon
                              </span>
                            </div>
                          )}
                          {m.bookingCta && (
                            <div className="pl-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => navigate("/booking")}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#DE6A07] hover:bg-[#C75D05] text-white text-xs font-semibold cursor-pointer"
                              >
                                <span>Book At-Your-Door Grooming</span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="max-w-[82%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-[#587538] text-white px-4 py-2.5 text-sm leading-relaxed shadow-xs">
                        {m.file && (
                          <div className="mb-1.5 text-xs text-white/85 flex items-center gap-1">
                            <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{m.file}</span>
                          </div>
                        )}
                        <div>{m.text}</div>
                      </div>
                    )}
                  </div>
                ))}

                {/* SAVED COMPLETION STATE CARD (Add another note / View record) */}
                {savedBannerSummary && (
                  <div className="pcp-msg-enter rounded-2xl bg-[#F1F6EB] border border-[#C6DAA9] p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="w-8 h-8 rounded-full bg-[#587538] text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="pcp-brand-font text-sm font-bold text-[#352D2A]">
                            Saved to {petName}’s record
                          </h3>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-white text-[#587538] font-semibold border border-[#D4E2C3]">
                            Today
                          </span>
                        </div>
                        <p className="text-xs text-[#546741] mt-1 leading-relaxed">{savedBannerSummary}</p>
                        <div className="mt-3.5 flex flex-col sm:flex-row gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSavedBannerSummary(null);
                              inputRef.current?.focus();
                            }}
                            className="px-4 py-2 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            + Add another note
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerOpen(true);
                              setHistoryOpen(true);
                            }}
                            className="px-4 py-2 rounded-full bg-white hover:bg-[#FAF7F4] text-[#587538] border border-[#94B46E] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            View record →
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* PINNED BOTTOM DOCK (Once conversation starts) */}
          {started && (
            <div className="shrink-0 bg-gradient-to-t from-[#FAF7F4] via-[#FAF7F4] to-[#FAF7F4]/90 pt-2 pb-3 sm:pb-4 px-4 sm:px-6 border-t border-[#DECFC7]/50">
              <div className="max-w-[700px] mx-auto space-y-2.5">
                {/* Contextual Quick Replies (One question at a time) */}
                {quickReplies.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {quickReplies.map((qr) => (
                      <button
                        key={qr.id}
                        type="button"
                        onClick={qr.onSelect}
                        className="pcp-chip-reply px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                      >
                        {qr.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* COLLAPSIBLE CAPTURED RECORD TRAY */}
                {totalCapturedCount > 0 && (
                  <div className="rounded-2xl bg-white border border-[#D4E2C3] shadow-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setTrayExpanded((prev) => !prev)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 bg-[#F1F6EB]/75 hover:bg-[#F1F6EB] transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#587538] shrink-0" />
                        <span className="text-xs font-semibold text-[#352D2A] truncate">
                          Captured for {petName}: {capturedParts.join(" · ")}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full shrink-0 font-semibold ${
                            allSavableDone && !medicalDraft
                              ? "bg-[#587538] text-white"
                              : allSavableDone && medicalDraft
                                ? "bg-[#FFFBEB] text-[#9A630F] border border-[#F3D78B]"
                                : "bg-white text-[#587538] border border-[#D4E2C3]"
                          }`}
                        >
                          {allSavableDone && !medicalDraft
                            ? "Saved ✓"
                            : allSavableDone && medicalDraft
                              ? "Draft only"
                              : "Unsaved"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#587538] shrink-0">
                        <span>{trayExpanded ? "Hide" : hasSavable ? "Review & save" : "View"}</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${trayExpanded ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </div>
                    </button>

                    {trayExpanded && (
                      <div className="p-3.5 border-t border-[#E6EEDB] space-y-3 bg-white">
                        <div className="space-y-2">
                          {dailyFieldRows.map((row) => (
                            <div
                              key={row.key}
                              className={`flex items-start justify-between gap-2 p-2 rounded-xl bg-white border ${
                                row.isAlert ? "border-[#E9CFA5]" : "border-[#E5EFE0]"
                              }`}
                            >
                              <div className="min-w-0">
                                <span
                                  className={`text-[11px] font-bold uppercase tracking-wider ${
                                    row.isAlert ? "text-[#9A630F]" : "text-[#587538]"
                                  }`}
                                >
                                  {row.label}
                                </span>
                                <div className="text-xs text-[#352D2A] mt-0.5">{row.text}</div>
                              </div>
                              {!todaySaved && (
                                <button
                                  type="button"
                                  onClick={() => removeCapturedField(row.key)}
                                  className="text-[#9D8B83] hover:text-[#352D2A] text-xs px-1 cursor-pointer"
                                  aria-label={`Remove ${row.label}`}
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}

                          {spendingDraft && (
                            <div className="flex items-start justify-between gap-2 p-2 rounded-xl bg-[#FFF7EE] border border-[#F0D4B8]">
                              <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#DE6A07]">
                                  Spending · {spendingDraft.category}
                                </span>
                                <div className="text-xs text-[#352D2A] mt-0.5">
                                  {spendingDraft.item} — <strong>${spendingDraft.amount} CAD</strong>
                                </div>
                              </div>
                              {!spendingSaved && (
                                <button
                                  type="button"
                                  onClick={() => removeCapturedField("spending")}
                                  className="text-[#9D8B83] hover:text-[#352D2A] text-xs px-1 cursor-pointer"
                                  aria-label="Remove expense"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          )}

                          {medicalDraft && (
                            <div className="flex items-start justify-between gap-2 p-2 rounded-xl bg-[#FFFBEB] border border-[#F3D78B]">
                              <div className="min-w-0">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A630F]">
                                  Medical Note · Draft Only
                                </span>
                                <div className="text-xs text-[#352D2A] mt-0.5">{medicalDraft}</div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeCapturedField("medical")}
                                className="text-[#9D8B83] hover:text-[#352D2A] text-xs px-1 cursor-pointer"
                                aria-label="Remove medical draft"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>

                        {medicalDraft && (
                          <div className="rounded-xl bg-[#FFFBEB] border border-[#F3D78B] p-2.5 text-xs text-[#8A5A12] leading-relaxed">
                            <strong>Medical note · Draft only:</strong> Backend medical record saving is not available
                            yet. You can copy this summary for your vet, while daily care &amp; spending records save
                            normally.
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setDrawerOpen(true)}
                            className="text-xs font-medium text-[#8B6357] hover:text-[#352D2A] cursor-pointer"
                          >
                            Open full record &amp; history →
                          </button>
                          {hasSavable && (
                            <button
                              type="button"
                              onClick={() => saveCapturedRecords()}
                              className="px-4 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              {spendingDraft && !spendingSaved && dailyCount === 0
                                ? "Save expense"
                                : `Save to ${petName}’s record`}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {composerElement}

                <p className="text-center text-[11px] text-[#9D8B83] pt-0.5">
                  Sample preview ·{" "}
                  <button
                    type="button"
                    onClick={() => resetSession()}
                    className="underline hover:text-[#587538] cursor-pointer"
                  >
                    Reset chat
                  </button>
                </p>
              </div>
            </div>
          )}
        </main>

        {/* COLLAPSIBLE RECORD & ON-DEMAND TOOLS DRAWER (Closed by default) */}
        {drawerOpen && (
          <>
            <div
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-[#352D2A]/30 z-30 lg:hidden"
              aria-hidden="true"
            />
            <aside className="fixed lg:static inset-x-0 bottom-0 lg:inset-auto max-h-[82vh] lg:max-h-none lg:w-[360px] bg-white border-t lg:border-t-0 lg:border-l border-[#DECFC7] rounded-t-3xl lg:rounded-none z-40 flex flex-col shrink-0 shadow-2xl lg:shadow-none">
              <div className="px-5 py-4 border-b border-[#EFE5DF] flex items-center justify-between gap-2 shrink-0">
                <div>
                  <h2 className="pcp-brand-font text-sm font-bold text-[#352D2A]">{petName}’s Record</h2>
                  <p className="text-xs text-[#8B6357] mt-0.5">Extracted from chat · History folded below</p>
                </div>
                <div className="flex items-center gap-1">
                  {started && (
                    <button
                      type="button"
                      onClick={() => resetSession()}
                      className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF7F4] border border-[#DECFC7] text-xs font-medium text-[#8B6357] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="w-8 h-8 rounded-full hover:bg-[#FAF7F4] text-[#8B6357] flex items-center justify-center cursor-pointer"
                    aria-label="Close record drawer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* 1. Today's Captured Check-in */}
                <section className="rounded-2xl bg-[#FAF7F4] border border-[#E5D9D2] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#352D2A]">Daily Check-in</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        todaySaved
                          ? "bg-[#587538] text-white font-semibold"
                          : dailyCount > 0
                            ? "bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538] font-semibold"
                            : "bg-white border border-[#DECFC7] text-[#8B6357]"
                      }`}
                    >
                      {todaySaved ? "Saved ✓" : dailyCount > 0 ? "Unsaved draft" : "Not logged"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-[#7B665D]">
                    <label htmlFor="pcp-record-date" className="font-medium">
                      Date
                    </label>
                    <input
                      id="pcp-record-date"
                      type="date"
                      max={localTodayIso()}
                      value={recordDate}
                      disabled={todaySaved}
                      onChange={(e) => {
                        if (e.target.value) setRecordDate(e.target.value);
                      }}
                      className="rounded-lg border border-[#DECFC7] bg-white px-2 py-1 text-xs text-[#352D2A] disabled:opacity-60"
                    />
                  </div>

                  {dailyFieldRows.length === 0 ? (
                    <p className="text-xs text-[#7B665D] leading-relaxed">
                      Nothing captured yet. Chat freely or tap <strong>Start today’s check-in</strong> — key details
                      appear here automatically.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {dailyFieldRows.map((row) => (
                        <div
                          key={row.key}
                          className={`flex items-start justify-between gap-2 p-2 rounded-xl bg-white border ${
                            row.isAlert ? "border-[#E9CFA5]" : "border-[#E5EFE0]"
                          }`}
                        >
                          <div className="min-w-0">
                            <span
                              className={`text-[11px] font-bold uppercase tracking-wider ${
                                row.isAlert ? "text-[#9A630F]" : "text-[#587538]"
                              }`}
                            >
                              {row.label}
                            </span>
                            <div className="text-xs text-[#352D2A] mt-0.5">{row.text}</div>
                          </div>
                          {!todaySaved && (
                            <button
                              type="button"
                              onClick={() => removeCapturedField(row.key)}
                              className="text-[#9D8B83] hover:text-[#352D2A] text-xs px-1 cursor-pointer"
                              aria-label={`Remove ${row.label}`}
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {dailyCount > 0 && !todaySaved && (
                    <button
                      type="button"
                      onClick={() => saveCapturedRecords()}
                      className="w-full py-2 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Save to {petName}’s record
                    </button>
                  )}
                </section>

                {/* 2. Spending Draft (On demand) */}
                {spendingDraft && (
                  <section className="rounded-2xl bg-[#FFF7EE] border border-[#F0D4B8] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#352D2A]">Captured Expense</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white text-[#DE6A07] border border-[#F0D4B8] font-medium">
                        {spendingSaved ? "Saved ✓" : "Ready to save"}
                      </span>
                    </div>
                    <div className="text-xs text-[#6B5445] space-y-1">
                      <div>
                        <strong>Item:</strong> {spendingDraft.item}
                      </div>
                      <div>
                        <strong>Total:</strong> ${spendingDraft.amount} CAD · {spendingDraft.category}
                      </div>
                    </div>
                    {!spendingSaved && (
                      <button
                        type="button"
                        onClick={() => saveCapturedRecords()}
                        className="w-full py-2 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Save expense
                      </button>
                    )}
                  </section>
                )}

                {/* 3. Medical Draft (Only if mentioned; explicitly marked non-persistent) */}
                {medicalDraft && (
                  <section className="rounded-2xl bg-[#FFFBEB] border border-[#F3D78B] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#6E470B]">Medical Visit Note</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-[#F3D78B] text-[#9A630F] font-semibold">
                        Not saved yet
                      </span>
                    </div>
                    <p className="text-xs text-[#7C5A21] leading-relaxed">{medicalDraft}</p>
                    <p className="text-xs text-[#9A630F] bg-white/80 rounded-xl p-2 border border-[#F3D78B]/70">
                      Medical record storage is coming soon. This draft stays only in your current chat for reference.
                    </p>
                  </section>
                )}

                {/* 4. Folded Accordions (History, Spending, Grooming, Care Focus) */}
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8B6357] px-1">
                    More for {petName} (on demand)
                  </p>

                  <details
                    open={historyOpen}
                    onToggle={(e) => setHistoryOpen((e.currentTarget as HTMLDetailsElement).open)}
                    className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden"
                  >
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>🗓️</span>
                        <span>Care History</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-1 border-t border-[#F3EAE4] space-y-2 text-xs">
                      {historyItems.map((item) => (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-xl ${
                            item.highlight ? "bg-[#F1F6EB] border border-[#D4E2C3]" : "bg-[#FAF7F4]"
                          }`}
                        >
                          <div className="flex justify-between font-semibold text-[#352D2A]">
                            <span>{item.dateLabel}</span>
                            <span className={item.badgeTone === "orange" ? "text-[#DE6A07]" : "text-[#587538]"}>
                              {item.badge}
                            </span>
                          </div>
                          <p className="text-[#7B665D] mt-0.5">{item.summary}</p>
                        </div>
                      ))}
                      <Link
                        to="/preview/care-history"
                        className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#587538] hover:underline"
                      >
                        <span>Open Care History preview</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </details>

                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>🧾</span>
                        <span>Spending &amp; Receipts</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-1 border-t border-[#F3EAE4] space-y-2 text-xs">
                      {spendingHistory.map((item) => (
                        <div
                          key={item.id}
                          className={`flex justify-between items-center py-1 ${
                            item.highlight ? "text-[#587538] font-medium" : "text-[#5D4D46]"
                          }`}
                        >
                          <span>{item.label}</span>
                          <span className="font-semibold text-[#352D2A]">{item.amount}</span>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          handleFreeInput(`Bought $58 salmon kibble for ${petName} today`);
                        }}
                        className="w-full mt-1 py-1.5 rounded-full border border-[#DECFC7] hover:border-[#587538] text-xs font-semibold text-[#587538] cursor-pointer"
                      >
                        + Log expense in chat
                      </button>
                    </div>
                  </details>

                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>✂️</span>
                        <span>Grooming &amp; Coat Care</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs text-[#6B5B53]">
                      <p>
                        Last session: <strong>5 days ago</strong> · Next suggested de-shedding tidy in ~3 weeks.
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/booking")}
                        className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-full bg-[#DE6A07] hover:bg-[#C75D05] text-white font-semibold text-xs cursor-pointer"
                      >
                        <span>Book At-Your-Door Grooming</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <Link to="/grooming/store-qr" className="font-semibold text-[#8B6357] hover:text-[#352D2A]">
                          I’m at a salon now →
                        </Link>
                        <Link to="/preview/care-history" className="font-semibold text-[#587538] hover:underline">
                          Past summaries →
                        </Link>
                      </div>
                    </div>
                  </details>

                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>🔔</span>
                        <span>Updates &amp; Reminders</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-[#FAF7F4] space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#587538]">Care Summary</div>
                        <div className="font-semibold text-[#352D2A]">Two-week Care Summary ready</div>
                        <Link
                          to="/preview/care-history?tab=summary"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#587538] hover:underline"
                        >
                          <span>Read summary</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#FAF7F4] space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#DE6A07]">Sample Booking</div>
                        <div className="font-semibold text-[#352D2A]">Your groomer is on the way</div>
                        <p className="text-[11px] text-[#7B665D]">{petName} · At-Your-Door Grooming (sample status)</p>
                      </div>
                    </div>
                  </details>

                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>⚙️</span>
                        <span>Care Focus Settings</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs">
                      <p className="text-[#7B665D]">Optional topics Companion keeps an eye on for {petName}:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {focusGoals.map((goal) => (
                          <button
                            key={goal.id}
                            type="button"
                            onClick={() =>
                              setFocusGoals((prev) =>
                                prev.map((g) => (g.id === goal.id ? { ...g, selected: !g.selected } : g)),
                              )
                            }
                            className={`px-2.5 py-1 rounded-full border cursor-pointer ${
                              goal.selected
                                ? "border-[#94B46E] bg-[#F1F6EB] text-[#587538] font-semibold"
                                : "border-[#DECFC7] bg-white text-[#7B665D]"
                            }`}
                          >
                            {goal.selected ? "✓ " : "+ "}
                            {goal.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </details>
                </div>

                <p className="text-[11px] text-center text-[#9D8B83] pt-2">
                  Design preview · sample pet data only · nothing is sent or saved to a server
                </p>
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}
