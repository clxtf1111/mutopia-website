import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ClipboardList,
  FileText,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import { Icon } from "@/components/common/Icon";
import {
  buildImageUrl,
  createMedicalVisit,
  createPetSpend,
  extractPetSpendReceipt,
  getCompanionChatCapability,
  getLocalOffers,
  getPetCareGoals,
  getPetCareSummary,
  getPetDailyLog,
  getPetSupplyItems,
  recordLocalOfferReach,
  savePetCareGoals,
  savePetDailyLog,
  sendCompanionChat,
  uploadMedicalVisitDocument,
  uploadPetSpendReceipt,
  type LocalOfferOut,
  type PetCareGoalKey,
  type PetCareSummaryOut,
  type PetDailyLogOut,
  type PetOut,
  type PetSpendingCategory,
  type PetSupplyItemOut,
} from "@/lib/api";
import type { CompanionScenario } from "./CompanionConversation";
import "./Companion.css";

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
  merchant: string;
  description: string;
  amount: string;
  spendDate: string;
  category: PetSpendingCategory;
  petId: number | null;
  receiptCurrency?: string | null;
  receiptSourceAmount?: string | null;
}

interface MedicalDraft {
  visitDate: string;
  reason: string;
  clinic: string;
  symptoms: string;
  findings: string;
  treatment: string;
  followUp: string;
}

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  files?: string[];
  capturedTags?: string[];
  medicalNote?: boolean;
  bookingCta?: boolean;
}

interface QuickReply {
  id: string;
  label: string;
  onSelect: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const previewPets: PetOut[] = [
  {
    id: -1,
    name: "Mochi",
    pet_type: "Dog",
    breed: "Cavapoo",
    birthday: "2021-05-14",
    gender: "Female",
    primary_photo: null,
    photos: [],
  },
];

const validScenarios: CompanionScenario[] = ["daily", "spending", "grooming", "medical", "chat"];

const careGoalOptions: { id: PetCareGoalKey; label: string; hint: string }[] = [
  { id: "daily_routine", label: "Daily routine", hint: "Keep a simple check-in habit" },
  { id: "activity", label: "Activity", hint: "Remember walks and play" },
  { id: "feeding", label: "Appetite & feeding", hint: "Notice eating changes" },
  { id: "coat_care", label: "Coat care", hint: "Keep grooming notes handy" },
  { id: "spending", label: "Pet spending", hint: "Keep purchase records together" },
  { id: "vet_follow_up", label: "Vet follow-up", hint: "Organize questions and visit notes" },
];

const spendingCategories: { value: PetSpendingCategory; label: string }[] = [
  { value: "food", label: "Food & treats" },
  { value: "medical", label: "Medical" },
  { value: "grooming", label: "Grooming" },
  { value: "supplies", label: "Supplies" },
  { value: "daycare_training", label: "Daycare & training" },
  { value: "other", label: "Other" },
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

function localDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function makeIdempotencyKey(prefix: string) {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function PetAvatar({ pet, size = "sm" }: { pet: PetOut; size?: "sm" | "lg" }) {
  const photo = pet.primary_photo || pet.photos?.[0];
  const dim = size === "lg" ? "w-14 h-14" : "w-6 h-6";
  const iconDim = size === "lg" ? "w-7 h-7" : "w-3.5 h-3.5";
  return (
    <span
      className={`inline-flex ${dim} shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538]`}
    >
      {photo ? (
        <img src={buildImageUrl(photo)} alt="" className="size-full object-cover" />
      ) : (
        <Icon name="pet" className={iconDim} aria-hidden="true" />
      )}
    </span>
  );
}

function CompanionOfferCard({ offer, petId }: { offer: LocalOfferOut; petId: number }) {
  const elementRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!elementRef.current || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (!timer && !sent) {
            timer = setTimeout(() => {
              sent = true;
              void recordLocalOfferReach(offer.id, petId).catch(() => undefined);
            }, 1000);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0.5] },
    );
    observer.observe(elementRef.current);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [offer.id, petId]);

  return (
    <article ref={elementRef} className="rounded-xl border border-[#E5D9D2] bg-[#FAF7F4] p-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold text-[#352D2A]">{offer.title}</h3>
          <p className="mt-0.5 text-[11px] font-semibold text-[#587538]">
            {offer.partner_name} · {offer.discount_label}
          </p>
          <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#7B665D]">{offer.description}</p>
        </div>
        {offer.promoted && (
          <span className="shrink-0 rounded-full bg-[#F1F6EB] border border-[#D4E2C3] px-2 py-0.5 text-[10px] font-semibold text-[#587538]">
            Promoted
          </span>
        )}
      </div>
    </article>
  );
}

export default function Companion({
  previewMode = false,
  initialScenario: initialScenarioProp,
}: {
  previewMode?: boolean;
  initialScenario?: CompanionScenario;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    pets: accountPets,
    activePetId: storeActivePetId,
    setActivePetId: setStoreActivePetId,
    isLoadingPets: accountIsLoadingPets,
    fetchPets,
  } = useAccountStore();
  const pets = previewMode ? previewPets : accountPets;
  const isLoadingPets = previewMode ? false : accountIsLoadingPets;

  const [previewActivePetId, setPreviewActivePetId] = useState<number | null>(
    previewMode ? previewPets[0].id : null,
  );
  const activePetId = previewMode ? previewActivePetId : storeActivePetId;
  const setActivePetId = previewMode ? setPreviewActivePetId : setStoreActivePetId;
  const [hasCheckedPets, setHasCheckedPets] = useState(false);
  const [petMenuOpen, setPetMenuOpen] = useState(false);

  // Live backend pet state
  const [todayCheckIn, setTodayCheckIn] = useState<"loading" | "saved" | "missing" | "unavailable">(
    previewMode ? "missing" : "loading",
  );
  const [todayLog, setTodayLog] = useState<PetDailyLogOut | null>(null);
  const [careSummary, setCareSummary] = useState<PetCareSummaryOut | null>(null);
  const [lowSupplyItems, setLowSupplyItems] = useState<PetSupplyItemOut[]>([]);
  const [matchedOffers, setMatchedOffers] = useState<LocalOfferOut[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);

  // Care focus preferences (folded in Record drawer)
  const [careGoalKeys, setCareGoalKeys] = useState<PetCareGoalKey[]>([]);
  const [careGoalNotes, setCareGoalNotes] = useState("");
  const [careGoalsLoading, setCareGoalsLoading] = useState(false);
  const [careGoalsSaving, setCareGoalsSaving] = useState(false);
  const [careGoalsNotice, setCareGoalsNotice] = useState("");
  const [careGoalsError, setCareGoalsError] = useState("");

  // Conversation & live extraction state
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<"free" | "checkin">("free");
  const [checkinStep, setCheckinStep] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);
  const [inputText, setInputText] = useState("");
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");

  // Real AI chat capability & per-session privacy consent
  const [chatAvailable, setChatAvailable] = useState(false);
  const [chatConsentChecked, setChatConsentChecked] = useState(false);
  const [chatConsentAccepted, setChatConsentAccepted] = useState(false);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);
  const [isSendingAi, setIsSendingAi] = useState(false);

  // Real receipt & medical files
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptConsentOpen, setReceiptConsentOpen] = useState(false);
  const [isReadingReceipt, setIsReadingReceipt] = useState(false);
  const [medicalFiles, setMedicalFiles] = useState<File[]>([]);

  // Captured structured records
  const [captured, setCaptured] = useState<CapturedDaily>(EMPTY_CAPTURED);
  const [recordDate, setRecordDate] = useState<string>(localDateString);
  const [dailySavedInSession, setDailySavedInSession] = useState(false);
  const [spendingDraft, setSpendingDraft] = useState<SpendingDraft | null>(null);
  const [spendingSaved, setSpendingSaved] = useState(false);
  const [medicalDraft, setMedicalDraft] = useState<MedicalDraft | null>(null);
  const [medicalSaved, setMedicalSaved] = useState(false);

  // Saving & UI surfaces
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [savedBannerSummary, setSavedBannerSummary] = useState<string | null>(null);
  const [trayExpanded, setTrayExpanded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const stageScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const medicalInputRef = useRef<HTMLInputElement | null>(null);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);
  const spendKeyRef = useRef("");
  const medicalKeyRef = useRef("");
  const aiRequestIdRef = useRef(0);
  const msgCounterRef = useRef(1);
  const appliedScenarioKeyRef = useRef<string | null>(null);
  const prevActivePetIdRef = useRef<number | null>(activePetId);

  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);
  const routeScenario = searchParams.get("scenario");
  const requestedPetId = Number(searchParams.get("pet_id")) || null;
  const requestedScenario =
    initialScenarioProp
    ?? (validScenarios.includes(routeScenario as CompanionScenario) ? (routeScenario as CompanionScenario) : null);

  // Fetch user pets
  useEffect(() => {
    if (previewMode) {
      setHasCheckedPets(true);
      return;
    }
    let active = true;
    void fetchPets().finally(() => {
      if (active) setHasCheckedPets(true);
    });
    return () => {
      active = false;
    };
  }, [fetchPets, previewMode]);

  useEffect(() => {
    if (requestedPetId && pets.some((pet) => pet.id === requestedPetId)) setActivePetId(requestedPetId);
  }, [requestedPetId, pets, setActivePetId]);

  useEffect(() => {
    if (!activePetId && pets.length > 0) {
      setActivePetId(requestedPetId && pets.some((pet) => pet.id === requestedPetId) ? requestedPetId : pets[0].id);
    }
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) {
      setActivePetId(pets[0]?.id ?? null);
    }
  }, [pets, activePetId, requestedPetId, setActivePetId]);

  // Check AI chat capability once
  useEffect(() => {
    if (previewMode) {
      setChatAvailable(false);
      return;
    }
    let active = true;
    void getCompanionChatCapability()
      .then((cap) => {
        if (active) setChatAvailable(cap.enabled);
      })
      .catch(() => {
        if (active) setChatAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [previewMode]);

  // Load pet-scoped backend data whenever activePetId changes
  useEffect(() => {
    if (!activePetId) return;
    if (previewMode) {
      setTodayCheckIn("missing");
      setCareGoalKeys(["daily_routine", "activity", "coat_care"]);
      setCareGoalNotes("");
      return;
    }
    let active = true;
    setTodayLog(null);
    setTodayCheckIn("loading");
    getPetDailyLog(activePetId, localDateString())
      .then((entry) => {
        if (active) {
          setTodayLog(entry);
          setTodayCheckIn(entry ? "saved" : "missing");
        }
      })
      .catch(() => {
        if (active) {
          setTodayLog(null);
          setTodayCheckIn("unavailable");
        }
      });

    getPetSupplyItems()
      .then((items) => {
        if (active) {
          setLowSupplyItems(items.filter((item) => item.is_low && (item.pet_id === null || item.pet_id === activePetId)));
        }
      })
      .catch(() => {
        if (active) setLowSupplyItems([]);
      });

    getPetCareSummary(activePetId)
      .then((summary) => {
        if (active) setCareSummary(summary);
      })
      .catch(() => {
        if (active) setCareSummary(null);
      });

    setCareGoalsLoading(true);
    setCareGoalsError("");
    getPetCareGoals(activePetId)
      .then((result) => {
        if (active) {
          setCareGoalKeys(result.goal_keys);
          setCareGoalNotes(result.notes);
        }
      })
      .catch((error: unknown) => {
        if (active) setCareGoalsError(error instanceof Error ? error.message : "Could not load care focus.");
      })
      .finally(() => {
        if (active) setCareGoalsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activePetId, previewMode]);

  useEffect(() => {
    if (!activePet || previewMode) {
      setMatchedOffers([]);
      setLoadingOffers(false);
      return;
    }
    let active = true;
    setLoadingOffers(true);
    getLocalOffers(activePet.pet_type, activePet.id)
      .then((result) => {
        if (!active) return;
        setMatchedOffers(
          [...result.items]
            .sort((left, right) => Number(right.promoted) - Number(left.promoted) || right.created_at.localeCompare(left.created_at))
            .slice(0, 2),
        );
      })
      .catch(() => {
        if (active) setMatchedOffers([]);
      })
      .finally(() => {
        if (active) setLoadingOffers(false);
      });
    return () => {
      active = false;
    };
  }, [activePet?.id, activePet?.pet_type, previewMode]);

  useEffect(() => {
    const el = stageScrollRef.current;
    if (el && started) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, savedBannerSummary, pendingAiPrompt, receiptConsentOpen, started]);

  useEffect(() => {
    const closeMenus = () => {
      setPetMenuOpen(false);
      setAttachMenuOpen(false);
    };
    document.addEventListener("click", closeMenus);
    return () => {
      document.removeEventListener("click", closeMenus);
      speechRef.current?.stop();
    };
  }, []);

  const expectedGroomingInterval =
    activePet?.grooming_frequency === "weekly"
      ? 7
      : activePet?.grooming_frequency === "bi_weekly"
        ? 14
        : activePet?.grooming_frequency === "monthly"
          ? 30
          : null;
  const daysSinceGrooming = careSummary?.last_grooming_date
    ? Math.max(
        0,
        Math.floor(
          (Date.parse(`${localDateString()}T00:00:00`) - Date.parse(`${careSummary.last_grooming_date}T00:00:00`)) /
            86_400_000,
        ),
      )
    : null;
  const groomingDue =
    expectedGroomingInterval !== null && daysSinceGrooming !== null && daysSinceGrooming >= expectedGroomingInterval;
  const todayHasChangeNotice = Boolean(
    todayLog
      && (todayLog.appetite_status === "changed"
        || todayLog.stool_status === "changed"
        || todayLog.mood_status === "different"),
  );
  const alertCount = Number(lowSupplyItems.length > 0) + Number(groomingDue) + Number(todayHasChangeNotice);

  const dailyCount = (["appetite", "stool", "mood", "activity", "water", "medication", "extra"] as const).filter((k) =>
    Boolean(captured[k]),
  ).length;
  const totalCapturedCount = dailyCount + (spendingDraft ? 1 : 0) + (medicalDraft ? 1 : 0);

  const appendMessage = (msg: Omit<ChatMessage, "id">) => {
    const id = msgCounterRef.current++;
    setMessages((prev) => [...prev, { ...msg, id }]);
  };

  const resetConversation = (nextPetId?: number) => {
    if (nextPetId !== undefined) setActivePetId(nextPetId);
    aiRequestIdRef.current += 1;
    spendKeyRef.current = "";
    medicalKeyRef.current = "";
    speechRef.current?.stop();
    setListening(false);
    setVoiceNotice("");
    setStarted(false);
    setMode("free");
    setCheckinStep(0);
    setMessages([]);
    setQuickReplies([]);
    setInputText("");
    setAttachMenuOpen(false);
    setPendingAiPrompt(null);
    setIsSendingAi(false);
    setReceiptFile(null);
    setReceiptConsentOpen(false);
    setIsReadingReceipt(false);
    setMedicalFiles([]);
    setCaptured(EMPTY_CAPTURED);
    setRecordDate(localDateString());
    setDailySavedInSession(false);
    setSpendingDraft(null);
    setSpendingSaved(false);
    setMedicalDraft(null);
    setMedicalSaved(false);
    setSaveError("");
    setSavedBannerSummary(null);
    setTrayExpanded(false);
  };

  useEffect(() => {
    if (prevActivePetIdRef.current !== null && activePetId !== null && prevActivePetIdRef.current !== activePetId) {
      resetConversation();
    }
    prevActivePetIdRef.current = activePetId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePetId]);

  const saveCareGoalsHandler = async () => {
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

  // Call real backend AI chat (only after per-session privacy consent)
  const callBackendAiChat = async (userText: string, existingHistory: ChatMessage[]) => {
    if (!activePet || previewMode || !chatAvailable) return;
    setIsSendingAi(true);
    setSaveError("");
    const reqId = ++aiRequestIdRef.current;
    try {
      const historyPayload = [
        ...existingHistory.map((m) => ({ role: m.role, content: m.text })),
        { role: "user" as const, content: userText },
      ].slice(-12);
      const response = await sendCompanionChat({
        petId: activePet.id,
        messages: historyPayload,
        externalAiConsent: true,
      });
      if (aiRequestIdRef.current === reqId) {
        appendMessage({ role: "assistant", text: response.reply });
      }
    } catch (error) {
      if (aiRequestIdRef.current === reqId) {
        setSaveError(error instanceof Error ? error.message : "Pet Companion could not reply right now.");
      }
    } finally {
      if (aiRequestIdRef.current === reqId) {
        setIsSendingAi(false);
      }
    }
  };

  // Save daily check-in to real backend
  const saveDailyToBackend = async (overrideCaptured?: CapturedDaily) => {
    if (!activePet) return;
    const daily = overrideCaptured ?? captured;
    const hasDaily = (["appetite", "stool", "mood", "activity", "water", "medication", "extra"] as const).some((k) =>
      Boolean(daily[k]),
    );
    if (!hasDaily) return;

    setIsSaving(true);
    setSaveError("");
    try {
      if (!previewMode) {
        const noteLines = [
          daily.activity ? `Movement today: ${daily.activity.status}${daily.activity.note ? ` (${daily.activity.note})` : ""}` : "",
          daily.extra ?? "",
        ].filter(Boolean);

        const saved = await savePetDailyLog(activePet.id, {
          log_date: recordDate || localDateString(),
          appetite_status: daily.appetite?.status === "Changed" ? "changed" : "normal",
          appetite_details: daily.appetite?.note ?? "",
          mood_status: daily.mood?.status === "Different" ? "different" : "good",
          mood_details: daily.mood?.note ?? "",
          stool_status: daily.stool?.status === "Changed" ? "changed" : "normal",
          stool_details: daily.stool?.note ?? "",
          activity_minutes: null,
          activity_distance_km: null,
          water_note: daily.water ?? "",
          medication_note: daily.medication ?? "",
          notes: noteLines.join("\n"),
        });
        if (recordDate === localDateString()) {
          setTodayLog(saved);
          setTodayCheckIn("saved");
        }
      }

      const parts: string[] = [];
      if (daily.appetite) parts.push(`Appetite: ${daily.appetite.status}`);
      if (daily.stool) parts.push(`Stool: ${daily.stool.status}`);
      if (daily.mood) parts.push(`Mood: ${daily.mood.status}`);
      if (daily.activity) parts.push(`Activity: ${daily.activity.status}`);
      if (daily.water) parts.push(`Water: ${daily.water}`);
      if (daily.medication) parts.push(`Medication: ${daily.medication}`);
      if (daily.extra) parts.push(`Note: ${daily.extra}`);

      setDailySavedInSession(true);
      setTrayExpanded(false);
      setQuickReplies([]);
      setSavedBannerSummary(
        previewMode
          ? `Preview only (not sent to server) · ${parts.join(" · ")}`
          : parts.join(" · ") || `Saved check-in for ${activePet.name}.`,
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save this check-in.");
    } finally {
      setIsSaving(false);
    }
  };

  // Save spending record + optional receipt photo to real backend
  const saveSpendingToBackend = async (overrideSpend?: SpendingDraft | null) => {
    const spend = overrideSpend !== undefined ? overrideSpend : spendingDraft;
    if (!spend) return;
    const amount = Number(spend.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSaveError("Enter a valid CAD amount before saving this expense.");
      setTrayExpanded(true);
      return;
    }

    setIsSaving(true);
    setSaveError("");
    try {
      if (!previewMode) {
        const saved = await createPetSpend({
          spend_date: spend.spendDate || localDateString(),
          category: spend.category,
          amount,
          idempotency_key: spendKeyRef.current || (spendKeyRef.current = makeIdempotencyKey("spend")),
          pet_id: spend.petId,
          merchant: spend.merchant.trim(),
          description: spend.description.trim() || "Receipt attached",
        });
        if (receiptFile) {
          try {
            await uploadPetSpendReceipt(saved.id, receiptFile);
          } catch {
            setSaveError(
              "The spending record was saved, but its receipt photo could not be uploaded. Retry saving to try uploading the photo again.",
            );
            setIsSaving(false);
            return;
          }
        }
      }
      setSpendingSaved(true);
      setTrayExpanded(false);
      setQuickReplies([]);
      setSavedBannerSummary(
        `Expense saved: ${spend.description || spend.merchant || "Pet purchase"} ($${amount.toFixed(2)} CAD)`,
      );
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not save this spending record.");
    } finally {
      setIsSaving(false);
    }
  };

  // Save medical visit summary + optional clinic documents to backend (with graceful fallback)
  const saveMedicalToBackend = async () => {
    if (!activePet || !medicalDraft) return;
    if (!medicalDraft.reason.trim()) {
      setSaveError("Please add a short reason for the visit before saving.");
      setDrawerOpen(true);
      return;
    }
    setIsSaving(true);
    setSaveError("");
    try {
      if (!previewMode) {
        const visit = await createMedicalVisit(activePet.id, {
          visit_date: medicalDraft.visitDate || localDateString(),
          reason: medicalDraft.reason.trim(),
          clinic_name: medicalDraft.clinic.trim(),
          observed_signs: medicalDraft.symptoms.trim(),
          clinic_findings: medicalDraft.findings.trim(),
          treatment: medicalDraft.treatment.trim(),
          follow_up: medicalDraft.followUp.trim(),
          cost_amount: null,
          idempotency_key: medicalKeyRef.current || (medicalKeyRef.current = makeIdempotencyKey("medical")),
        });
        for (const file of medicalFiles) {
          const alreadyUploaded = visit.documents.some(
            (doc) => doc.filename === file.name && doc.size_bytes === file.size,
          );
          if (!alreadyUploaded) {
            await uploadMedicalVisitDocument(visit.id, file);
          }
        }
      }
      setMedicalSaved(true);
      setTrayExpanded(false);
      setSavedBannerSummary(
        previewMode
          ? `Preview only — medical visit draft not saved (${medicalDraft.reason}).`
          : `Medical visit summary saved to Care History (${medicalDraft.reason}).`,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "";
      setSaveError(
        msg
          ? `Medical saving unavailable right now (${msg}). Your draft remains here in chat for reference.`
          : "Medical record saving isn’t available on this server yet — your draft remains here for reference.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Scan receipt photo via real AI OCR after per-photo user consent
  const scanReceiptWithAI = async () => {
    if (!receiptFile || !activePet) return;
    if (previewMode) {
      setSaveError("Preview mode does not send receipt photos to AI. Continue manually instead.");
      return;
    }
    setIsReadingReceipt(true);
    setSaveError("");
    try {
      const extracted = await extractPetSpendReceipt(receiptFile, true);
      const currency = extracted.currency?.trim().toUpperCase() || null;
      const sourceAmount = extracted.amount?.trim() || null;
      const draft: SpendingDraft = {
        merchant: extracted.merchant || "",
        description: extracted.description || receiptFile.name,
        amount: currency === "CAD" ? sourceAmount ?? "" : "",
        spendDate: extracted.spend_date || localDateString(),
        category: extracted.category || "other",
        petId: activePet.id,
        receiptCurrency: currency,
        receiptSourceAmount: sourceAmount,
      };
      setSpendingDraft(draft);
      setSpendingSaved(false);
      setReceiptConsentOpen(false);
      setTrayExpanded(true);
      appendMessage({
        role: "assistant",
        text: "I’ve read the receipt and placed the details in your captured tray below. Check the CAD amount and details before saving.",
        capturedTags: [draft.amount ? `Expense: $${draft.amount} CAD` : "Receipt extracted"],
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not read this receipt. You can enter the details manually.");
    } finally {
      setIsReadingReceipt(false);
    }
  };

  // Guided one-question-at-a-time daily check-in
  const startGuidedCheckin = (petOverride?: PetOut) => {
    const target = petOverride ?? activePet;
    if (!target) return;
    setStarted(true);
    setMode("checkin");
    setCheckinStep(1);
    setSavedBannerSummary(null);
    setSaveError("");
    appendMessage({
      role: "assistant",
      text: `Let’s do a quick check-in for ${target.name}. I’ll ask one thing at a time.\n\nFirst, how has ${target.name}’s appetite been today?`,
    });
    setQuickReplies([
      {
        id: "qr-app-normal",
        label: "Eating normally",
        onSelect: () => handleCheckinReply("Eating normally", 1, EMPTY_CAPTURED, target),
      },
      {
        id: "qr-app-changed",
        label: "Ate less / changed",
        onSelect: () => handleCheckinReply("Ate less / changed", 1, EMPTY_CAPTURED, target),
      },
    ]);
  };

  const handleCheckinReply = (
    answer: string,
    stepOverride?: number,
    currentCaptured?: CapturedDaily,
    petOverride?: PetOut,
  ) => {
    const target = petOverride ?? activePet;
    if (!target) return;
    const step = stepOverride ?? checkinStep;
    const base = currentCaptured ?? captured;
    const lower = answer.toLowerCase();

    appendMessage({ role: "user", text: answer });

    if (step === 1) {
      const changed =
        lower.includes("less") || lower.includes("change") || lower.includes("skip") || lower.includes("not");
      const nextAppetite: CapturedField = changed ? { status: "Changed", note: answer } : { status: "Normal" };
      const nextCaptured: CapturedDaily = { ...base, appetite: nextAppetite };
      setCaptured(nextCaptured);
      setDailySavedInSession(false);

      if (changed && answer === "Ate less / changed") {
        setCheckinStep(11);
        appendMessage({
          role: "assistant",
          text: `What changed with ${target.name}’s eating? A few words is enough.`,
          capturedTags: ["Appetite: Changed"],
        });
        setQuickReplies([
          { id: "qr-app-d1", label: "Skipped a meal", onSelect: () => handleCheckinReply("Skipped a meal", 11, nextCaptured, target) },
          { id: "qr-app-d2", label: "Ate less than usual", onSelect: () => handleCheckinReply("Ate less than usual", 11, nextCaptured, target) },
        ]);
        return;
      }

      setCheckinStep(2);
      appendMessage({
        role: "assistant",
        text: `Got it. How was ${target.name}’s stool today?`,
        capturedTags: [`Appetite: ${nextAppetite.status}`],
      });
      setQuickReplies([
        { id: "qr-stool-normal", label: "Normal", onSelect: () => handleCheckinReply("Normal", 2, nextCaptured, target) },
        { id: "qr-stool-soft", label: "Softer / changed", onSelect: () => handleCheckinReply("Softer / changed", 2, nextCaptured, target) },
        { id: "qr-stool-skip", label: "Skip", onSelect: () => handleCheckinReply("Skip", 2, nextCaptured, target) },
      ]);
      return;
    }

    if (step === 11) {
      const nextCaptured: CapturedDaily = { ...base, appetite: { status: "Changed", note: answer } };
      setCaptured(nextCaptured);
      setCheckinStep(2);
      appendMessage({
        role: "assistant",
        text: `Noted. How was ${target.name}’s stool today?`,
      });
      setQuickReplies([
        { id: "qr-stool-normal", label: "Normal", onSelect: () => handleCheckinReply("Normal", 2, nextCaptured, target) },
        { id: "qr-stool-soft", label: "Softer / changed", onSelect: () => handleCheckinReply("Softer / changed", 2, nextCaptured, target) },
        { id: "qr-stool-skip", label: "Skip", onSelect: () => handleCheckinReply("Skip", 2, nextCaptured, target) },
      ]);
      return;
    }

    if (step === 2) {
      let nextCaptured = base;
      const tags: string[] = [];
      if (lower !== "skip") {
        const changed = lower.includes("soft") || lower.includes("change") || lower.includes("loose");
        const nextStool: CapturedField = changed ? { status: "Changed", note: answer } : { status: "Normal" };
        nextCaptured = { ...base, stool: nextStool };
        setCaptured(nextCaptured);
        setDailySavedInSession(false);
        tags.push(`Stool: ${nextStool.status}`);
      }
      setCheckinStep(3);
      appendMessage({
        role: "assistant",
        text: `And how are ${target.name}’s mood and activity today?`,
        capturedTags: tags.length ? tags : undefined,
      });
      setQuickReplies([
        { id: "qr-mood-good", label: "Happy & walked / played", onSelect: () => handleCheckinReply("Happy & walked / played", 3, nextCaptured, target) },
        { id: "qr-mood-low", label: "Quieter / less active", onSelect: () => handleCheckinReply("Quieter / less active", 3, nextCaptured, target) },
      ]);
      return;
    }

    if (step === 3) {
      const low = lower.includes("quiet") || lower.includes("less") || lower.includes("tired");
      const nextMood: CapturedField = low ? { status: "Different", note: answer } : { status: "Good" };
      const nextActivity: CapturedField = low ? { status: "Less active", note: answer } : { status: "Walked / played" };
      const nextCaptured: CapturedDaily = { ...base, mood: nextMood, activity: nextActivity };
      setCaptured(nextCaptured);
      setDailySavedInSession(false);
      setMode("free");
      setCheckinStep(0);
      setTrayExpanded(true);

      appendMessage({
        role: "assistant",
        text: `All set! I’ve organized today’s check-in for ${target.name} in the tray below. Review it and tap Save whenever it looks right.`,
        capturedTags: [`Mood: ${nextMood.status}`, `Activity: ${nextActivity.status}`],
      });
      setQuickReplies([
        { id: "qr-save-checkin", label: `Save to ${target.name}’s record`, onSelect: () => void saveDailyToBackend(nextCaptured) },
        {
          id: "qr-add-more",
          label: "Add water / meds / note",
          onSelect: () => {
            setQuickReplies([]);
            inputRef.current?.focus();
          },
        },
      ]);
    }
  };

  // Handle free-form input: auto-extract structured data + route to real AI chat (or local guidance)
  const handleFreeInput = (rawText: string) => {
    if (!activePet) return;
    const text = rawText.trim();
    if (!text) return;

    setStarted(true);
    setSavedBannerSummary(null);
    setSaveError("");

    if (mode === "checkin" && checkinStep > 0) {
      handleCheckinReply(text);
      return;
    }

    const previousMessages = messages;
    appendMessage({ role: "user", text });

    const lower = text.toLowerCase();

    // 1. Spending detection
    const priceMatch = text.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
    if (
      lower.includes("bought")
      || lower.includes("spent")
      || lower.includes("paid")
      || lower.includes("$")
      || (lower.includes("kibble") && Boolean(priceMatch))
    ) {
      const amount = priceMatch ? Number(priceMatch[1]).toFixed(2) : "";
      const category: PetSpendingCategory = lower.includes("groom")
        ? "grooming"
        : lower.includes("vet") || lower.includes("clinic")
          ? "medical"
          : lower.includes("toy") || lower.includes("shampoo") || lower.includes("leash")
            ? "supplies"
            : "food";
      const draft: SpendingDraft = {
        merchant: "",
        description: text,
        amount,
        spendDate: localDateString(),
        category,
        petId: activePet.id,
      };
      setSpendingDraft(draft);
      setSpendingSaved(false);
      setTrayExpanded(true);
      appendMessage({
        role: "assistant",
        text: amount
          ? `I captured a $${amount} CAD expense for ${activePet.name} in the tray below. Review the category or date and tap Save when ready.`
          : `I started a spending draft for ${activePet.name} below — add the CAD total in the tray to save it.`,
        capturedTags: [amount ? `Expense: $${amount} CAD` : "Spending draft"],
      });
      setQuickReplies([
        ...(amount ? [{ id: "qr-save-spend", label: "Save expense", onSelect: () => void saveSpendingToBackend(draft) }] : []),
        { id: "qr-open-spend-drawer", label: "Edit details", onSelect: () => setDrawerOpen(true) },
      ]);
      return;
    }

    // 2. Medical / Vet visit detection (only surfaced on demand)
    if (
      lower.includes("vet")
      || lower.includes("clinic")
      || lower.includes("vaccine")
      || lower.includes("doctor")
      || lower.includes("医院")
    ) {
      const draft: MedicalDraft = {
        visitDate: localDateString(),
        reason: text,
        clinic: "",
        symptoms: "",
        findings: "",
        treatment: "",
        followUp: "",
      };
      setMedicalDraft(draft);
      setMedicalSaved(false);
      setTrayExpanded(true);
      appendMessage({
        role: "assistant",
        text: `I’ve started a medical visit note for ${activePet.name} in the tray below. You can attach clinic documents with the + button or open the Record drawer to add clinic details before saving.`,
        medicalNote: true,
      });
      setQuickReplies([
        { id: "qr-edit-med", label: "Review & save medical note", onSelect: () => setDrawerOpen(true) },
        { id: "qr-med-checkin", label: "Also log today’s check-in", onSelect: () => startGuidedCheckin() },
      ]);
      return;
    }

    // 3. Grooming detection
    if (
      lower.includes("groom")
      || lower.includes("bath")
      || lower.includes("brush")
      || lower.includes("shed")
      || lower.includes("洗护")
    ) {
      const lastInfo =
        daysSinceGrooming !== null
          ? `It has been ${daysSinceGrooming} days since ${activePet.name}’s last recorded grooming.`
          : `You can book At-Your-Door Grooming or check in at a partner salon right from here.`;
      appendMessage({
        role: "assistant",
        text: `${lastInfo} Every visit automatically adds to ${activePet.name}’s care record. Would you like to book grooming or add a coat note for today?`,
        bookingCta: true,
      });
      setQuickReplies([
        { id: "qr-groom-checkin", label: "Start today’s check-in", onSelect: () => startGuidedCheckin() },
        { id: "qr-groom-history", label: "See grooming history", onSelect: () => navigate(previewMode ? "/preview/care-history?tab=grooming" : "/account/reports#grooming-history") },
      ]);
      return;
    }

    // 4. General Q&A -> Extract daily care details automatically!
    const nextCaptured: CapturedDaily = { ...captured };
    const tags: string[] = [];

    if (
      lower.includes("breakfast")
      || lower.includes("skip")
      || lower.includes("ate")
      || lower.includes("eat")
      || lower.includes("appetite")
      || lower.includes("饭")
    ) {
      nextCaptured.appetite = { status: "Changed", note: text };
      tags.push("Appetite: Changed");
    }
    if (lower.includes("stool") || lower.includes("poop") || lower.includes("diarrhea") || lower.includes("soft")) {
      nextCaptured.stool = { status: "Changed", note: text };
      tags.push("Stool: Changed");
    }
    if (
      lower.includes("tired")
      || lower.includes("sleep")
      || lower.includes("quiet")
      || lower.includes("lethargic")
      || lower.includes("anxious")
    ) {
      nextCaptured.mood = { status: "Different", note: text };
      tags.push("Mood: Different");
    }
    if (lower.includes("walk") || lower.includes("park") || lower.includes("play")) {
      nextCaptured.activity = { status: "Walked / played", note: text };
      tags.push("Activity: Walked / played");
    }
    if (lower.includes("water") || lower.includes("drink") || lower.includes("thirst")) {
      nextCaptured.water = text;
      tags.push("Water note");
    }
    if (lower.includes("pill") || lower.includes("dose") || lower.includes("heartworm") || lower.includes("med")) {
      nextCaptured.medication = text;
      tags.push("Medication note");
    }
    if (tags.length === 0) {
      nextCaptured.extra = text;
      tags.push("Daily note captured");
    }

    setCaptured(nextCaptured);
    setDailySavedInSession(false);

    // If backend AI chat is available: ask consent once (or call immediately if already consented)
    if (chatAvailable && !previewMode) {
      if (chatConsentAccepted) {
        void callBackendAiChat(text, previousMessages);
        setQuickReplies([
          { id: "qr-save-extracted", label: `Save captured note`, onSelect: () => void saveDailyToBackend(nextCaptured) },
        ]);
      } else {
        setPendingAiPrompt(text);
        appendMessage({
          role: "assistant",
          text: `I’ve captured this detail for ${activePet.name} in your record tray below. Confirm AI consent below if you’d also like an AI reply, or tap Save anytime.`,
          capturedTags: tags,
        });
      }
      return;
    }

    // Fallback when AI chat is disabled on backend: structured supportive response + one follow-up
    appendMessage({
      role: "assistant",
      text: `Got it — I’ve captured this update for ${activePet.name} in today’s tray below. Would you like to save it now, or run through the quick check-in questions?`,
      capturedTags: tags,
    });
    setQuickReplies([
      { id: "qr-save-now-local", label: `Save to ${activePet.name}’s record`, onSelect: () => void saveDailyToBackend(nextCaptured) },
      { id: "qr-more-checkin", label: "Finish today’s check-in", onSelect: () => startGuidedCheckin() },
    ]);
  };

  // Honor explicit ?scenario= deep links cleanly
  useEffect(() => {
    if (!activePet || !requestedScenario) return;
    const key = `${activePet.id}:${requestedScenario}`;
    if (appliedScenarioKeyRef.current === key) return;
    appliedScenarioKeyRef.current = key;

    if (requestedScenario === "daily") {
      startGuidedCheckin(activePet);
    } else if (requestedScenario === "spending") {
      setStarted(true);
      setSpendingDraft({
        merchant: "",
        description: "",
        amount: "",
        spendDate: localDateString(),
        category: "food",
        petId: activePet.id,
      });
      setSpendingSaved(false);
      setTrayExpanded(true);
      appendMessage({
        role: "assistant",
        text: `Ready to log an expense for ${activePet.name}. Tell me what you bought and the CAD total, or tap + to attach a receipt photo.`,
      });
    } else if (requestedScenario === "medical") {
      setStarted(true);
      setMedicalDraft({
        visitDate: localDateString(),
        reason: "",
        clinic: "",
        symptoms: "",
        findings: "",
        treatment: "",
        followUp: "",
      });
      setMedicalSaved(false);
      setDrawerOpen(true);
      appendMessage({
        role: "assistant",
        text: `Tell me what brought ${activePet.name} to the clinic, or attach clinic documents with the + button.`,
        medicalNote: true,
      });
    } else if (requestedScenario === "grooming") {
      setStarted(true);
      appendMessage({
        role: "assistant",
        text: `What would you like to do for ${activePet.name}’s grooming?`,
        bookingCta: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePet?.id, requestedScenario]);

  const submitComposer = () => {
    const val = inputText.trim();
    if (!val || isSendingAi) return;
    setInputText("");
    handleFreeInput(val);
  };

  const toggleVoice = () => {
    if (listening) {
      speechRef.current?.stop();
      setListening(false);
      setVoiceNotice("");
      return;
    }
    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      setVoiceNotice("Voice input isn’t supported in this browser — you can type or use device dictation.");
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.lang = "en-CA";
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (event) => {
        const spoken = Array.from(event.results)
          .map((r) => r[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (spoken) setInputText(spoken);
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNotice("Microphone permission wasn’t available. Check browser settings and try again.");
      };
      rec.onend = () => {
        setListening(false);
        setVoiceNotice("");
      };
      speechRef.current = rec;
      setListening(true);
      setVoiceNotice("Listening… tap again to stop.");
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleReceiptSelected = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !activePet) return;
    setStarted(true);
    setReceiptFile(file);
    setReceiptConsentOpen(true);
    setAttachMenuOpen(false);
    setSaveError("");
    appendMessage({ role: "user", text: `Attached receipt: ${file.name}`, files: [file.name] });
    if (receiptInputRef.current) receiptInputRef.current.value = "";
  };

  const handleMedicalDocsSelected = (files: FileList | null) => {
    if (!files?.length || !activePet) return;
    const selected = Array.from(files);
    setStarted(true);
    setMedicalFiles((prev) => [...prev, ...selected]);
    setMedicalDraft(
      (prev) =>
        prev ?? {
          visitDate: localDateString(),
          reason: "",
          clinic: "",
          symptoms: "",
          findings: "",
          treatment: "",
          followUp: "",
        },
    );
    setMedicalSaved(false);
    setTrayExpanded(true);
    setAttachMenuOpen(false);
    appendMessage({
      role: "user",
      text: `Attached ${selected.length === 1 ? selected[0].name : `${selected.length} clinic documents`}`,
      files: selected.map((f) => f.name),
    });
    appendMessage({
      role: "assistant",
      text: `Attached to ${activePet.name}’s medical visit draft. Open the Record drawer to add a short visit reason and save.`,
      medicalNote: true,
    });
    if (medicalInputRef.current) medicalInputRef.current.value = "";
  };

  const removeCapturedField = (field: keyof CapturedDaily | "spending" | "medical") => {
    if (field === "spending") {
      setSpendingDraft(null);
      setSpendingSaved(false);
      setReceiptFile(null);
      return;
    }
    if (field === "medical") {
      setMedicalDraft(null);
      setMedicalSaved(false);
      setMedicalFiles([]);
      return;
    }
    setCaptured((prev) => ({ ...prev, [field]: null }));
    setDailySavedInSession(false);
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
      if (typeof val === "string") return { key, label, text: val, isAlert: false };
      const f = val as CapturedField;
      return {
        key,
        label,
        text: f.note ? `${f.status} — ${f.note}` : f.status,
        isAlert: ["Changed", "Different", "Less active"].includes(f.status),
      };
    });

  const hasSavableDaily = dailyCount > 0 && !dailySavedInSession;
  const hasSavableSpend = Boolean(spendingDraft) && !spendingSaved;
  const hasSavableMedical = Boolean(medicalDraft) && !medicalSaved;
  const hasAnySavable = hasSavableDaily || hasSavableSpend || hasSavableMedical;

  const capturedParts: string[] = [];
  if (dailyCount > 0) capturedParts.push(`${dailyCount} daily ${dailyCount === 1 ? "detail" : "details"}`);
  if (spendingDraft) capturedParts.push("1 expense");
  if (medicalDraft) capturedParts.push("1 medical draft");

  const petName = activePet?.name ?? "your pet";

  const composerElement = (
    <div className="w-full">
      <div className="cmp-composer-shell rounded-[26px] p-2.5 sm:p-3 relative">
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
            {/* Secondary Photo / Receipt / Document Entry (+) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAttachMenuOpen((prev) => !prev);
              }}
              className="w-9 h-9 rounded-full hover:bg-[#FAF7F4] border border-transparent hover:border-[#DECFC7] text-[#8B6357] flex items-center justify-center transition-colors cursor-pointer"
              title="Add receipt photo or clinic document"
              aria-label="Add receipt photo or clinic document"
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
                  ref={receiptInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => handleReceiptSelected(e.target.files)}
                />
                <input
                  ref={medicalInputRef}
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => handleMedicalDocsSelected(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => receiptInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-xl hover:bg-[#FAF7F4] text-left flex items-center gap-2.5 text-xs text-[#352D2A] cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#8B6357] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Receipt photo</div>
                    <div className="text-[11px] text-[#8B6357]">Read with AI or enter manually</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => medicalInputRef.current?.click()}
                  className="w-full px-3 py-2 rounded-xl hover:bg-[#FAF7F4] text-left flex items-center gap-2.5 text-xs text-[#352D2A] cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#8B6357] shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">Clinic document</div>
                    <div className="text-[11px] text-[#8B6357]">PDF or image for a visit note</div>
                  </div>
                </button>
              </div>
            )}

            {/* Voice input inside composer */}
            <button
              type="button"
              onClick={toggleVoice}
              aria-pressed={listening}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                listening
                  ? "cmp-pulse-mic bg-[#F1F6EB] border-[#587538] text-[#587538]"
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
            disabled={!inputText.trim() || isSendingAi}
            aria-label="Send message"
            className="w-9 h-9 rounded-full bg-[#587538] hover:bg-[#47602C] disabled:opacity-40 text-white flex items-center justify-center shadow-xs transition-all cursor-pointer disabled:cursor-not-allowed"
          >
            {isSendingAi ? (
              <span className="w-4 h-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {voiceNotice && (
        <p role="status" className="mt-1.5 px-2 text-xs text-[#587538]">
          {voiceNotice}
        </p>
      )}
    </div>
  );

  // Empty state: user has no pets yet
  if (!activePet && !isLoadingPets && hasCheckedPets) {
    return (
      <div className="companion-workspace w-full px-4 py-6 sm:px-6">
        <section className="mx-auto max-w-lg rounded-3xl border border-[#DECFC7] bg-[#FAF7F4] px-6 py-12 text-center shadow-xs">
          <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538]">
            <Icon name="pet" className="size-7" aria-hidden="true" />
          </span>
          <h1 className="cmp-brand-font text-xl font-bold text-[#352D2A]">Add a pet to get started</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#7B665D]">
            Pet Companion keeps conversations, daily check-ins, and care history organized around each pet.
          </p>
          <Link
            to="/account/pets/new"
            className="cmp-btn-primary mt-6 inline-flex h-[48px] items-center justify-center rounded-full px-7 text-sm font-semibold"
          >
            Add a pet
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="companion-workspace flex flex-col w-full min-h-[calc(100dvh-160px)] lg:min-h-[calc(100dvh-140px)] px-2 sm:px-4 pb-4">
      <div className="flex-1 flex flex-col rounded-2xl sm:rounded-3xl bg-[#FAF7F4] border border-[#DECFC7]/80 overflow-hidden shadow-xs min-h-[600px]">
        {/* SLIM COMPANION TOP BAR (Synced with Global Pet Switcher; keeps dropdown only in standalone previewMode) */}
        <div className="bg-[#FAF7F4]/95 border-b border-[#DECFC7]/75 px-3.5 sm:px-5 h-14 flex items-center justify-between gap-2 shrink-0">
          {/* Left: Active Pet + Live Today Status Pill */}
          <div className="relative min-w-0">
            {previewMode ? (
              <>
                <button
                  type="button"
                  disabled={!activePet}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPetMenuOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-2.5 sm:pr-3 py-1 rounded-full bg-white border border-[#DECFC7] hover:border-[#94B46E] shadow-xs transition-all cursor-pointer max-w-full"
                >
                  {activePet && <PetAvatar pet={activePet} size="sm" />}
                  <span className="cmp-brand-font text-xs font-bold text-[#352D2A] truncate">
                    {activePet ? activePet.name : isLoadingPets ? "Loading…" : "Select pet"}
                  </span>
                  {activePet && (
                    <span
                      className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                        todayCheckIn === "saved" || dailySavedInSession
                          ? "bg-[#F1F6EB] text-[#587538] border border-[#D4E2C3] font-semibold"
                          : dailyCount > 0
                            ? "bg-[#F1F6EB] text-[#587538]"
                            : "bg-[#F5EFEA] text-[#8B6357]"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          todayCheckIn === "saved" || dailySavedInSession
                            ? "bg-[#587538]"
                            : dailyCount > 0
                              ? "bg-[#94B46E]"
                              : "bg-[#C49A8A]"
                        }`}
                      />
                      <span>
                        {todayCheckIn === "saved" || dailySavedInSession
                          ? "Logged today ✓"
                          : dailyCount > 0
                            ? `${dailyCount} captured · unsaved`
                            : todayCheckIn === "loading"
                              ? "Checking…"
                              : "Not logged today"}
                      </span>
                    </span>
                  )}
                  <ChevronDown className="w-3.5 h-3.5 text-[#8B6357] shrink-0" aria-hidden="true" />
                </button>

                {petMenuOpen && pets.length > 0 && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 mt-2 w-60 rounded-2xl bg-white border border-[#DECFC7] shadow-lg p-1.5 z-40"
                  >
                    <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8B6357]">
                      Switch pet
                    </div>
                    {pets.map((pet) => {
                      const selected = pet.id === activePetId;
                      return (
                        <button
                          key={pet.id}
                          type="button"
                          onClick={() => {
                            setPetMenuOpen(false);
                            if (pet.id !== activePetId) resetConversation(pet.id);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left cursor-pointer mt-0.5 ${
                            selected ? "bg-[#F1F6EB]" : "hover:bg-[#FAF7F4]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PetAvatar pet={pet} size="sm" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#352D2A] truncate">{pet.name}</div>
                              <div className="text-[11px] text-[#7B665D] truncate">
                                {[pet.breed, pet.pet_type].filter(Boolean).join(" · ") || "Pet profile"}
                              </div>
                            </div>
                          </div>
                          {selected && <Check className="w-3.5 h-3.5 text-[#587538] shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white border border-[#DECFC7]/90 max-w-full">
                {activePet && <PetAvatar pet={activePet} size="sm" />}
                <span className="cmp-brand-font text-xs font-bold text-[#352D2A] truncate">
                  {activePet ? activePet.name : isLoadingPets ? "Loading…" : "Pet Companion"}
                </span>
                {activePet && (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                      todayCheckIn === "saved" || dailySavedInSession
                        ? "bg-[#F1F6EB] text-[#587538] border border-[#D4E2C3] font-semibold"
                        : dailyCount > 0
                          ? "bg-[#F1F6EB] text-[#587538]"
                          : "bg-[#F5EFEA] text-[#8B6357]"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        todayCheckIn === "saved" || dailySavedInSession
                          ? "bg-[#587538]"
                          : dailyCount > 0
                            ? "bg-[#94B46E]"
                            : "bg-[#C49A8A]"
                      }`}
                    />
                    <span>
                      {todayCheckIn === "saved" || dailySavedInSession
                        ? "Logged today ✓"
                        : dailyCount > 0
                          ? `${dailyCount} captured`
                          : todayCheckIn === "loading"
                            ? "Checking…"
                            : "Not logged today"}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right: Reset (sm+) + Collapsible Record Drawer Button */}
          <div className="flex items-center gap-2 shrink-0">
            {started && (
              <button
                type="button"
                onClick={() => resetConversation()}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white border border-[#DECFC7] hover:border-[#8B6357] text-xs font-medium text-[#8B6357] hover:text-[#352D2A] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Open pet record and history"
              className="relative inline-flex items-center justify-center gap-1.5 h-9 min-w-9 px-2.5 sm:px-3 rounded-full bg-white border border-[#DECFC7] hover:border-[#587538] text-xs font-semibold text-[#352D2A] transition-all cursor-pointer"
            >
              <ClipboardList className="w-4 h-4 text-[#587538]" aria-hidden="true" />
              <span className="hidden sm:inline">Record</span>
              {totalCapturedCount > 0 ? (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#587538] text-white text-[11px] font-bold inline-flex items-center justify-center">
                  {totalCapturedCount}
                </span>
              ) : alertCount > 0 ? (
                <span className="w-2 h-2 rounded-full bg-[#DE6A07]" title="Updates & reminders available" />
              ) : null}
            </button>
          </div>
        </div>

        {/* MAIN BODY: SINGLE-FOCUS STAGE + COLLAPSIBLE RECORD DRAWER */}
        <div className="flex-1 flex min-h-0 relative overflow-hidden">
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            <div ref={stageScrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6">
              {!started ? (
                /* WELCOME VIEW (ChatGPT / Gemini Single-Focus Entry) */
                <div className="max-w-[660px] mx-auto min-h-full flex flex-col justify-center py-8 sm:py-10">
                  <div className="text-center mb-6">
                    {activePet && (
                      <div className="mb-3 flex justify-center">
                        <PetAvatar pet={activePet} size="lg" />
                      </div>
                    )}

                    {/* Mobile status chip */}
                    {activePet && (
                      <div className="sm:hidden mb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#F5EFEA] text-[#8B6357]">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              todayCheckIn === "saved" ? "bg-[#587538]" : "bg-[#C49A8A]"
                            }`}
                          />
                          <span>
                            {todayCheckIn === "saved" ? "Logged today ✓" : "Today’s record not logged yet"}
                          </span>
                        </span>
                      </div>
                    )}

                    <h1 className="cmp-brand-font text-2xl sm:text-[30px] font-bold text-[#352D2A] leading-tight">
                      {todayCheckIn === "saved"
                        ? `${petName} is logged for today`
                        : `How is ${petName} doing today?`}
                    </h1>
                    <p className="mt-2 text-xs sm:text-sm text-[#7B665D] max-w-[500px] mx-auto leading-relaxed">
                      Ask anything about <span className="font-semibold text-[#352D2A]">{petName}</span>, or tell me
                      how today is going — I’ll ask one thing at a time and organize key details into your record.
                    </p>
                  </div>

                  {/* PRIMARY FOCAL POINT: FREE-CHAT COMPOSER */}
                  {composerElement}

                  {/* ONE CLEAR PRIMARY CTA + SUBTLE STARTERS */}
                  <div className="mt-5 flex flex-col items-center gap-4">
                    <button
                      type="button"
                      disabled={!activePet}
                      onClick={() => startGuidedCheckin()}
                      className="cmp-btn-primary w-full sm:w-auto px-7 h-[48px] rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4 text-[#D4E2C3]" aria-hidden="true" />
                      <span>
                        {todayCheckIn === "saved"
                          ? "Update or add to today’s check-in"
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
                          className="cmp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>💬</span>
                          <span>“{petName} skipped breakfast &amp; seems tired”</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFreeInput(`Bought $58 kibble for ${petName} today`)}
                          className="cmp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>🧾</span>
                          <span>“Log a pet expense”</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFreeInput(`When is ${petName}’s next grooming due?`)}
                          className="cmp-chip-starter px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>✂️</span>
                          <span>“Grooming &amp; coat care”</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="mt-7 text-center text-[11px] text-[#9D8B83]">
                    <Link to={previewMode ? "/preview/care-history" : "/account/reports"} className="underline hover:text-[#587538]">
                      Care History
                    </Link>
                    {" · "}
                    <Link to="/account/pets" className="underline hover:text-[#587538]">
                      Pet Profiles
                    </Link>
                    {alertCount > 0 && (
                      <>
                        {" · "}
                        <button
                          type="button"
                          onClick={() => setDrawerOpen(true)}
                          className="underline text-[#DE6A07] hover:text-[#B95705] cursor-pointer"
                        >
                          {alertCount} care {alertCount === 1 ? "update" : "updates"}
                        </button>
                      </>
                    )}
                  </p>
                </div>
              ) : (
                /* ACTIVE CONVERSATION THREAD */
                <div className="max-w-[680px] mx-auto py-5 pb-6 space-y-4">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`cmp-msg-enter flex items-start gap-2.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}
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
                            {m.medicalNote && (
                              <div className="inline-flex items-center gap-1.5 pl-1 text-[11px] text-[#9A630F]">
                                <span className="px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#F3D78B] font-semibold">
                                  Clinic documents remain source of medical advice
                                </span>
                              </div>
                            )}
                            {m.bookingCta && (
                              <div className="pl-1 pt-0.5 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => navigate("/booking")}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#DE6A07] hover:bg-[#C75D05] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <span>Book At-Your-Door Grooming</span>
                                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate("/grooming/store-qr")}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#DECFC7] hover:border-[#8B6357] text-[#8B6357] text-xs font-semibold cursor-pointer"
                                >
                                  <span>I’m at a salon now</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="max-w-[82%] sm:max-w-[75%] rounded-2xl rounded-tr-sm bg-[#587538] text-white px-4 py-2.5 text-sm leading-relaxed shadow-xs">
                          {m.files && m.files.length > 0 && (
                            <div className="mb-1.5 text-xs text-white/85 flex items-center gap-1">
                              <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{m.files.join(" · ")}</span>
                            </div>
                          )}
                          <div>{m.text}</div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Inline AI Consent Prompt (Only when backend AI chat is enabled and user hasn't consented yet) */}
                  {pendingAiPrompt && chatAvailable && !chatConsentAccepted && activePet && (
                    <div className="cmp-msg-enter rounded-2xl bg-white border border-[#D4E2C3] p-4 space-y-2.5 shadow-2xs">
                      <p className="text-xs font-bold text-[#352D2A]">Enable AI replies for this chat?</p>
                      <p className="text-xs leading-5 text-[#7B665D]">
                        Your messages and {activePet.name}’s name, type, and breed are sent to Mutopia’s AI service.
                        Care history, medical records, photos, and spending are not attached automatically. Pet
                        Companion is not a veterinarian.
                      </p>
                      <label className="flex items-start gap-2 text-xs text-[#352D2A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chatConsentChecked}
                          onChange={(e) => setChatConsentChecked(e.target.checked)}
                          className="mt-0.5 accent-[#587538]"
                        />
                        <span>I agree to send this chat and basic pet details to the AI service.</span>
                      </label>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={!chatConsentChecked}
                          onClick={() => {
                            const promptToSend = pendingAiPrompt;
                            setChatConsentAccepted(true);
                            setPendingAiPrompt(null);
                            void callBackendAiChat(promptToSend, messages.slice(0, -1));
                          }}
                          className="px-4 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
                        >
                          Allow &amp; get AI reply
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingAiPrompt(null)}
                          className="px-3.5 py-1.5 rounded-full border border-[#DECFC7] text-xs font-medium text-[#8B6357] cursor-pointer"
                        >
                          No thanks, just keep my note
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Per-photo Receipt AI OCR Consent Card */}
                  {receiptConsentOpen && receiptFile && (
                    <div className="cmp-msg-enter rounded-2xl bg-white border border-[#D4E2C3] p-4 space-y-2.5 shadow-2xs">
                      <p className="text-xs font-bold text-[#352D2A]">Receipt attached: {receiptFile.name}</p>
                      <p className="text-xs leading-5 text-[#7B665D]">
                        If you choose AI reading, this receipt photo will be sent to Mutopia’s AI service to extract the
                        merchant, CAD total, date, and items. You review everything before saving.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={previewMode || isReadingReceipt}
                          onClick={() => void scanReceiptWithAI()}
                          className="px-4 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {isReadingReceipt ? "Reading receipt…" : "Send photo for AI reading"}
                        </button>
                        <button
                          type="button"
                          disabled={isReadingReceipt}
                          onClick={() => {
                            setReceiptConsentOpen(false);
                            setSpendingDraft({
                              merchant: "",
                              description: receiptFile.name,
                              amount: "",
                              spendDate: localDateString(),
                              category: "other",
                              petId: activePet?.id ?? null,
                            });
                            setSpendingSaved(false);
                            setTrayExpanded(true);
                          }}
                          className="px-3.5 py-1.5 rounded-full border border-[#DECFC7] text-xs font-semibold text-[#587538] cursor-pointer"
                        >
                          Continue manually
                        </button>
                      </div>
                    </div>
                  )}

                  {isSendingAi && (
                    <p role="status" className="pl-10 text-xs text-[#587538]">
                      Pet Companion is replying…
                    </p>
                  )}

                  {saveError && (
                    <div
                      role="alert"
                      className="rounded-xl bg-[#FFF5F1] border border-[#F0C8B8] px-3.5 py-2.5 text-xs text-[#9B4E35]"
                    >
                      {saveError}
                    </div>
                  )}

                  {/* SAVED COMPLETION STATE CARD */}
                  {savedBannerSummary && (
                    <div className="cmp-msg-enter rounded-2xl bg-[#F1F6EB] border border-[#C6DAA9] p-4">
                      <div className="flex items-start gap-3">
                        <span className="w-8 h-8 rounded-full bg-[#587538] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="cmp-brand-font text-sm font-bold text-[#352D2A]">
                              Saved to {petName}’s record
                            </h3>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-white text-[#587538] font-semibold border border-[#D4E2C3]">
                              {recordDate === localDateString() ? "Today" : recordDate}
                            </span>
                          </div>
                          <p className="text-xs text-[#546741] mt-1 leading-relaxed">{savedBannerSummary}</p>
                          <div className="mt-3 flex flex-col sm:flex-row gap-2">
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
                            <Link
                              to={previewMode ? "/preview/care-history" : "/account/reports"}
                              className="px-4 py-2 rounded-full bg-white hover:bg-[#FAF7F4] text-[#587538] border border-[#94B46E] text-xs font-semibold text-center transition-colors"
                            >
                              View record →
                            </Link>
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
              <div className="shrink-0 bg-gradient-to-t from-[#FAF7F4] via-[#FAF7F4] to-[#FAF7F4]/90 pt-2 pb-3 px-4 sm:px-6 border-t border-[#DECFC7]/50">
                <div className="max-w-[680px] mx-auto space-y-2.5">
                  {quickReplies.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {quickReplies.map((qr) => (
                        <button
                          key={qr.id}
                          type="button"
                          onClick={qr.onSelect}
                          className="cmp-chip-reply px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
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
                              !hasAnySavable
                                ? "bg-[#587538] text-white"
                                : "bg-white text-[#587538] border border-[#D4E2C3]"
                            }`}
                          >
                            {!hasAnySavable ? "Saved ✓" : "Unsaved"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#587538] shrink-0">
                          <span>{trayExpanded ? "Hide" : hasAnySavable ? "Review & save" : "View"}</span>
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
                                {!dailySavedInSession && (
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
                              <div className="p-2.5 rounded-xl bg-[#FFF7EE] border border-[#F0D4B8] space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#DE6A07]">
                                    Expense Draft
                                  </span>
                                  {!spendingSaved && (
                                    <button
                                      type="button"
                                      onClick={() => removeCapturedField("spending")}
                                      className="text-[#9D8B83] hover:text-[#352D2A] cursor-pointer"
                                      aria-label="Remove expense draft"
                                    >
                                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                                {spendingDraft.receiptCurrency && spendingDraft.receiptCurrency !== "CAD" && (
                                  <p className="text-[11px] text-[#9A630F]">
                                    Receipt appears to be {spendingDraft.receiptSourceAmount ?? ""}{" "}
                                    {spendingDraft.receiptCurrency}. Confirm the CAD amount below.
                                  </p>
                                )}
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    placeholder="CAD amount"
                                    disabled={spendingSaved}
                                    value={spendingDraft.amount}
                                    onChange={(e) =>
                                      setSpendingDraft((prev) => (prev ? { ...prev, amount: e.target.value } : prev))
                                    }
                                    className="rounded-lg border border-[#DECFC7] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                                  />
                                  <select
                                    disabled={spendingSaved}
                                    value={spendingDraft.category}
                                    onChange={(e) =>
                                      setSpendingDraft((prev) =>
                                        prev ? { ...prev, category: e.target.value as PetSpendingCategory } : prev,
                                      )
                                    }
                                    className="rounded-lg border border-[#DECFC7] bg-white px-2 py-1.5 text-xs text-[#352D2A]"
                                  >
                                    {spendingCategories.map((c) => (
                                      <option key={c.value} value={c.value}>
                                        {c.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            )}

                            {medicalDraft && (
                              <div className="flex items-start justify-between gap-2 p-2 rounded-xl bg-[#FFFBEB] border border-[#F3D78B]">
                                <div className="min-w-0">
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A630F]">
                                    Medical Visit Draft
                                  </span>
                                  <div className="text-xs text-[#352D2A] mt-0.5">
                                    {medicalDraft.reason || "Add reason in Record drawer"}
                                  </div>
                                </div>
                                {!medicalSaved && (
                                  <button
                                    type="button"
                                    onClick={() => removeCapturedField("medical")}
                                    className="text-[#9D8B83] hover:text-[#352D2A] cursor-pointer"
                                    aria-label="Remove medical draft"
                                  >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setDrawerOpen(true)}
                              className="text-xs font-medium text-[#8B6357] hover:text-[#352D2A] cursor-pointer"
                            >
                              Open full record &amp; history →
                            </button>
                            <div className="flex flex-wrap gap-2">
                              {hasSavableDaily && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void saveDailyToBackend()}
                                  className="px-4 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {isSaving ? "Saving…" : `Save to ${petName}’s record`}
                                </button>
                              )}
                              {hasSavableSpend && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void saveSpendingToBackend()}
                                  className="px-4 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {isSaving ? "Saving…" : "Save expense"}
                                </button>
                              )}
                              {hasSavableMedical && !hasSavableDaily && !hasSavableSpend && (
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => void saveMedicalToBackend()}
                                  className="px-4 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                  {isSaving ? "Saving…" : "Save medical visit"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {composerElement}

                  <p className="text-center text-[11px] text-[#9D8B83] pt-0.5">
                    Chat messages aren’t saved until you tap Save ·{" "}
                    <button
                      type="button"
                      onClick={() => resetConversation()}
                      className="underline hover:text-[#587538] cursor-pointer"
                    >
                      New chat
                    </button>
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* COLLAPSIBLE RECORD & ON-DEMAND DRAWER (Full-screen on mobile; side panel on lg+) */}
          {drawerOpen && activePet && (
            <aside className="fixed inset-0 h-[100dvh] w-full lg:static lg:inset-auto lg:h-auto lg:w-[350px] bg-white lg:border-l border-[#DECFC7] z-50 lg:z-30 flex flex-col shrink-0">
              <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFE5DF] flex items-center justify-between gap-2 shrink-0 bg-[#FAF7F4]/90 lg:bg-white">
                <div>
                  <h2 className="cmp-brand-font text-sm font-bold text-[#352D2A]">{activePet.name}’s Record</h2>
                  <p className="text-xs text-[#8B6357] mt-0.5">Captured from chat · More folded below</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {started && (
                    <button
                      type="button"
                      onClick={() => resetConversation()}
                      className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#DECFC7] text-xs font-medium text-[#8B6357] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>New</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex items-center gap-1 px-2.5 lg:px-0 lg:w-8 h-8 rounded-full bg-white lg:bg-transparent border border-[#DECFC7] lg:border-0 hover:bg-[#FAF7F4] text-[#8B6357] justify-center text-xs font-semibold cursor-pointer"
                    aria-label="Close record drawer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span className="lg:hidden">Close</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* 1. Daily Check-in Card */}
                <section className="rounded-2xl bg-[#FAF7F4] border border-[#E5D9D2] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#352D2A]">Daily Check-in</span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        dailySavedInSession || (todayCheckIn === "saved" && dailyCount === 0)
                          ? "bg-[#587538] text-white font-semibold"
                          : dailyCount > 0
                            ? "bg-[#F1F6EB] border border-[#D4E2C3] text-[#587538] font-semibold"
                            : "bg-white border border-[#DECFC7] text-[#8B6357]"
                      }`}
                    >
                      {dailySavedInSession || (todayCheckIn === "saved" && dailyCount === 0)
                        ? "Saved ✓"
                        : dailyCount > 0
                          ? "Unsaved draft"
                          : "Not logged"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-[#7B665D]">
                    <label htmlFor="cmp-record-date" className="font-medium">
                      Date
                    </label>
                    <input
                      id="cmp-record-date"
                      type="date"
                      max={localDateString()}
                      value={recordDate}
                      disabled={dailySavedInSession}
                      onChange={(e) => {
                        if (e.target.value) setRecordDate(e.target.value);
                      }}
                      className="rounded-lg border border-[#DECFC7] bg-white px-2 py-1 text-xs text-[#352D2A] disabled:opacity-60"
                    />
                  </div>

                  {dailyFieldRows.length > 0 ? (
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
                          {!dailySavedInSession && (
                            <button
                              type="button"
                              onClick={() => removeCapturedField(row.key)}
                              className="text-[#9D8B83] hover:text-[#352D2A] cursor-pointer"
                              aria-label={`Remove ${row.label}`}
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : todayLog ? (
                    <div className="rounded-xl bg-white border border-[#E5EFE0] p-2.5 text-xs text-[#546741] space-y-1">
                      <div>
                        <strong>Appetite:</strong> {todayLog.appetite_status}
                        {todayLog.appetite_details ? ` — ${todayLog.appetite_details}` : ""}
                      </div>
                      <div>
                        <strong>Stool:</strong> {todayLog.stool_status}
                        {todayLog.stool_details ? ` — ${todayLog.stool_details}` : ""}
                      </div>
                      <div>
                        <strong>Mood:</strong> {todayLog.mood_status}
                        {todayLog.mood_details ? ` — ${todayLog.mood_details}` : ""}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#7B665D] leading-relaxed">
                      Nothing captured yet. Chat freely or tap <strong>Start today’s check-in</strong> — key details
                      appear here automatically.
                    </p>
                  )}

                  {hasSavableDaily && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void saveDailyToBackend()}
                      className="w-full py-2 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {isSaving ? "Saving…" : `Save to ${activePet.name}’s record`}
                    </button>
                  )}
                </section>

                {/* 2. Spending Draft Card (On demand) */}
                {spendingDraft && (
                  <section className="rounded-2xl bg-[#FFF7EE] border border-[#F0D4B8] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#352D2A]">Captured Expense</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white text-[#DE6A07] border border-[#F0D4B8] font-medium">
                        {spendingSaved ? "Saved ✓" : "Draft"}
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <input
                        placeholder="Merchant (optional)"
                        disabled={spendingSaved}
                        value={spendingDraft.merchant}
                        onChange={(e) =>
                          setSpendingDraft((prev) => (prev ? { ...prev, merchant: e.target.value } : prev))
                        }
                        className="w-full rounded-lg border border-[#DECFC7] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                      />
                      <input
                        placeholder="Item or description"
                        disabled={spendingSaved}
                        value={spendingDraft.description}
                        onChange={(e) =>
                          setSpendingDraft((prev) => (prev ? { ...prev, description: e.target.value } : prev))
                        }
                        className="w-full rounded-lg border border-[#DECFC7] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          placeholder="Total CAD"
                          disabled={spendingSaved}
                          value={spendingDraft.amount}
                          onChange={(e) =>
                            setSpendingDraft((prev) => (prev ? { ...prev, amount: e.target.value } : prev))
                          }
                          className="rounded-lg border border-[#DECFC7] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                        />
                        <input
                          type="date"
                          max={localDateString()}
                          disabled={spendingSaved}
                          value={spendingDraft.spendDate}
                          onChange={(e) =>
                            setSpendingDraft((prev) => (prev ? { ...prev, spendDate: e.target.value } : prev))
                          }
                          className="rounded-lg border border-[#DECFC7] bg-white px-2 py-1.5 text-xs text-[#352D2A]"
                        />
                      </div>
                      <select
                        disabled={spendingSaved}
                        value={spendingDraft.category}
                        onChange={(e) =>
                          setSpendingDraft((prev) =>
                            prev ? { ...prev, category: e.target.value as PetSpendingCategory } : prev,
                          )
                        }
                        className="w-full rounded-lg border border-[#DECFC7] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                      >
                        {spendingCategories.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      {receiptFile && (
                        <p className="text-[11px] text-[#7B665D] flex items-center gap-1">
                          <Paperclip className="w-3 h-3" aria-hidden="true" />
                          <span>{receiptFile.name}</span>
                        </p>
                      )}
                    </div>
                    {!spendingSaved && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void saveSpendingToBackend()}
                        className="w-full py-2 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {isSaving ? "Saving…" : "Save spending record"}
                      </button>
                    )}
                  </section>
                )}

                {/* 3. Medical Visit Draft Card (Only shown on demand) */}
                {medicalDraft && (
                  <section className="rounded-2xl bg-[#FFFBEB] border border-[#F3D78B] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#6E470B]">Medical Visit Note</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-[#F3D78B] text-[#9A630F] font-semibold">
                        {medicalSaved ? "Saved ✓" : "Draft"}
                      </span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <input
                        placeholder="Reason for visit (required)"
                        disabled={medicalSaved}
                        value={medicalDraft.reason}
                        onChange={(e) =>
                          setMedicalDraft((prev) => (prev ? { ...prev, reason: e.target.value } : prev))
                        }
                        className="w-full rounded-lg border border-[#F3D78B] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                      />
                      <input
                        placeholder="Clinic name (optional)"
                        disabled={medicalSaved}
                        value={medicalDraft.clinic}
                        onChange={(e) =>
                          setMedicalDraft((prev) => (prev ? { ...prev, clinic: e.target.value } : prev))
                        }
                        className="w-full rounded-lg border border-[#F3D78B] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                      />
                      <textarea
                        rows={2}
                        placeholder="Clinic findings / treatment (optional)"
                        disabled={medicalSaved}
                        value={medicalDraft.findings}
                        onChange={(e) =>
                          setMedicalDraft((prev) => (prev ? { ...prev, findings: e.target.value } : prev))
                        }
                        className="w-full rounded-lg border border-[#F3D78B] bg-white px-2.5 py-1.5 text-xs text-[#352D2A]"
                      />
                      {medicalFiles.length > 0 && (
                        <p className="text-[11px] text-[#7C5A21] flex items-center gap-1">
                          <Paperclip className="w-3 h-3" aria-hidden="true" />
                          <span>{medicalFiles.map((f) => f.name).join(" · ")}</span>
                        </p>
                      )}
                    </div>
                    <p className="text-[11px] text-[#9A630F] leading-4">
                      Clinic diagnoses and instructions remain attributed to the clinic source documents.
                    </p>
                    {!medicalSaved && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void saveMedicalToBackend()}
                        className="w-full py-2 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {isSaving ? "Saving…" : "Save medical visit summary"}
                      </button>
                    )}
                  </section>
                )}

                {/* 4. Folded Accordions (All Secondary Features On Demand) */}
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#8B6357] px-1">
                    More for {activePet.name}
                  </p>

                  {/* Care History */}
                  <details
                    open={historyOpen}
                    onToggle={(e) => setHistoryOpen((e.currentTarget as HTMLDetailsElement).open)}
                    className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden"
                  >
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>🗓️</span>
                        <span>Care History &amp; Profiles</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs">
                      <Link
                        to={previewMode ? "/preview/care-history" : "/account/reports"}
                        className="flex items-center justify-between py-1 font-semibold text-[#587538] hover:underline"
                      >
                        <span>Open Care History</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/account/pets"
                        className="flex items-center justify-between py-1 font-medium text-[#8B6357] hover:text-[#352D2A]"
                      >
                        <span>Manage Pet Profiles</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </details>

                  {/* Spending & Supplies */}
                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>🧾</span>
                        <span>Spending &amp; Supplies</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs">
                      {lowSupplyItems.length > 0 && (
                        <div className="rounded-xl bg-[#FFFDF6] border border-[#E7DDBE] p-2.5 text-[#74664C]">
                          <p className="font-semibold text-[#5D4A2E]">Supplies running low</p>
                          <p className="mt-0.5 text-[11px]">
                            {lowSupplyItems
                              .slice(0, 3)
                              .map((i) => `${i.name} (${i.quantity} ${i.unit})`)
                              .join(" · ")}
                          </p>
                        </div>
                      )}
                      <Link
                        to="/account/supplies"
                        className="flex items-center justify-between py-1 font-medium text-[#587538] hover:underline"
                      >
                        <span>Food &amp; care supplies</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        to="/account/expenses"
                        className="flex items-center justify-between py-1 font-medium text-[#8B6357] hover:text-[#352D2A]"
                      >
                        <span>All pet expenses</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </details>

                  {/* Grooming */}
                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>✂️</span>
                        <span>Grooming &amp; Coat Care</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs text-[#6B5B53]">
                      {daysSinceGrooming !== null && (
                        <p>
                          Last recorded grooming: <strong>{daysSinceGrooming} days ago</strong>
                          {groomingDue ? " (may be due soon)" : ""}.
                        </p>
                      )}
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
                        <Link
                          to={previewMode ? "/preview/care-history?tab=grooming" : "/account/reports#grooming-history"}
                          className="font-semibold text-[#587538] hover:underline"
                        >
                          Past summaries →
                        </Link>
                      </div>
                    </div>
                  </details>

                  {/* Updates & Reminders */}
                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>🔔</span>
                        <span>Updates &amp; Reminders</span>
                        {alertCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FFF5EB] text-[#DE6A07] text-[10px] font-bold">
                            {alertCount}
                          </span>
                        )}
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs">
                      {todayHasChangeNotice && todayLog && (
                        <div className="p-2.5 rounded-xl bg-[#FFFCF5] border border-[#E9DFC9] text-[#74664C] space-y-1">
                          <div className="font-semibold text-[#5D4A2E]">Noticed a change today</div>
                          {todayLog.appetite_status === "changed" && (
                            <p>Appetite: {todayLog.appetite_details || "Changed"}</p>
                          )}
                          {todayLog.stool_status === "changed" && <p>Stool: {todayLog.stool_details || "Changed"}</p>}
                          {todayLog.mood_status === "different" && (
                            <p>Mood: {todayLog.mood_details || "Different"}</p>
                          )}
                        </div>
                      )}
                      {groomingDue && (
                        <div className="p-2.5 rounded-xl bg-[#F1F6EB] text-[#546741]">
                          It has been {daysSinceGrooming} days since {activePet.name}’s last recorded grooming.
                        </div>
                      )}
                      <Link
                        to="/account/notifications"
                        className="flex items-center justify-between py-1 font-semibold text-[#587538] hover:underline"
                      >
                        <span>Open all updates &amp; reminders</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </details>

                  {/* Local Offers */}
                  {!previewMode && (
                    <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                      <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                        <span className="flex items-center gap-2">
                          <span>🎁</span>
                          <span>Local Offers for {activePet.name}</span>
                        </span>
                        <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                      </summary>
                      <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2 text-xs">
                        {matchedOffers.length > 0 ? (
                          <div className="space-y-2">
                            {matchedOffers.map((offer) => (
                              <CompanionOfferCard key={offer.id} offer={offer} petId={activePet.id} />
                            ))}
                          </div>
                        ) : (
                          <p className="text-[#7B665D]">
                            {loadingOffers
                              ? "Looking for local matches…"
                              : "No offers matching this pet’s profile and area right now."}
                          </p>
                        )}
                        <Link
                          to={`/account/offers?pet_id=${activePet.id}`}
                          className="flex items-center justify-between pt-1 font-semibold text-[#587538] hover:underline"
                        >
                          <span>See all local offers</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </details>
                  )}

                  {/* Care Focus Preferences (Real backend save) */}
                  <details className="group rounded-2xl border border-[#E5D9D2] bg-white overflow-hidden">
                    <summary className="px-3.5 py-2.5 text-xs font-semibold text-[#352D2A] flex items-center justify-between cursor-pointer list-none hover:bg-[#FAF7F4]">
                      <span className="flex items-center gap-2">
                        <span>⚙️</span>
                        <span>Care Focus Settings</span>
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#8B6357] group-open:rotate-180 transition-transform" />
                    </summary>
                    <div className="px-3.5 pb-3 pt-2 border-t border-[#F3EAE4] space-y-2.5 text-xs">
                      <p className="text-[#7B665D]">
                        Saved per pet · never used for offers or sent with free-form AI chat.
                      </p>
                      {careGoalsError && <p className="text-[#9B4E35]">{careGoalsError}</p>}
                      <div className="flex flex-wrap gap-1.5">
                        {careGoalOptions.map((goal) => {
                          const selected = careGoalKeys.includes(goal.id);
                          return (
                            <button
                              key={goal.id}
                              type="button"
                              disabled={careGoalsLoading || previewMode}
                              onClick={() => {
                                setCareGoalsNotice("");
                                setCareGoalKeys((current) =>
                                  selected ? current.filter((k) => k !== goal.id) : [...current, goal.id],
                                );
                              }}
                              className={`px-2.5 py-1 rounded-full border cursor-pointer disabled:opacity-60 ${
                                selected
                                  ? "border-[#94B46E] bg-[#F1F6EB] text-[#587538] font-semibold"
                                  : "border-[#DECFC7] bg-white text-[#7B665D]"
                              }`}
                            >
                              {selected ? "✓ " : "+ "}
                              {goal.label}
                            </button>
                          );
                        })}
                      </div>
                      <textarea
                        rows={2}
                        maxLength={600}
                        disabled={previewMode}
                        value={careGoalNotes}
                        onChange={(e) => {
                          setCareGoalsNotice("");
                          setCareGoalNotes(e.target.value);
                        }}
                        placeholder="Optional focus note (e.g. steadier walking routine)…"
                        className="w-full rounded-xl border border-[#DECFC7] bg-[#FAF7F4] px-2.5 py-1.5 text-xs text-[#352D2A]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#587538]">
                          {careGoalsLoading ? "Loading…" : careGoalsNotice}
                        </span>
                        {!previewMode && (
                          <button
                            type="button"
                            disabled={careGoalsLoading || careGoalsSaving}
                            onClick={() => void saveCareGoalsHandler()}
                            className="px-3.5 py-1.5 rounded-full bg-[#587538] hover:bg-[#47602C] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            {careGoalsSaving ? "Saving…" : "Save focus"}
                          </button>
                        )}
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
