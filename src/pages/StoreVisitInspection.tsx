import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, LoaderCircle, PawPrint, Store } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Spinner } from "@/components/common/Spinner";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import {
  deleteStoreVisitPhoto,
  getStoreVisit,
  submitStoreVisit,
  updateStoreVisit,
  updateStoreVisitPhoto,
  uploadStoreVisitPhoto,
  type InspectionArea,
  type InspectionPhotoClassification,
  type InspectionPhotoOut,
  type StoreVisitOut,
  type StoreVisitPhotoOut,
} from "@/lib/api";
import { compressInspectionImage } from "@/lib/imageCompression";
import { InspectionAreaSection } from "@/modules/groomer/components/InspectionAreaSection";
import { InspectionPhotoReview } from "@/modules/groomer/components/InspectionPhotoReview";
import { INSPECTION_STEPS, OBSERVATION_GROUPS } from "@/modules/groomer/photoHealthConfig";

const STEP_NUMBERS = [1, 2, 3, 4, 5] as const;
const IMPRESSIONS = [
  ["grade_a", "Grade A: Optimal", "Healthy and stable. Routine grooming only."],
  ["grade_b", "Grade B: Minor Care", "Minor findings or targeted coat care may help."],
  ["grade_c", "Grade C: Attention Needed", "Persistent concerns should be discussed with a veterinarian."],
  ["grade_d", "Grade D: High Risk", "A veterinarian should assess significant or worsening concerns."],
] as const;

function toStoreArea(area: InspectionArea) {
  return area === "skin" ? "coat_skin" : area;
}

function toInspectionArea(area: string): InspectionArea {
  return (area === "coat_skin" ? "skin" : area) as InspectionArea;
}

function toInspectionPhoto(photo: StoreVisitPhotoOut): InspectionPhotoOut {
  return {
    id: photo.id,
    area: toInspectionArea(photo.area),
    url: photo.url,
    original_filename: photo.original_filename,
    source_mime_type: photo.source_mime_type,
    normalized_mime_type: photo.source_mime_type || "image/jpeg",
    size_bytes: photo.size_bytes,
    classification: photo.classification ?? "normal",
    finding_hints: photo.finding_hints ?? [],
    description: photo.description ?? "",
    confirmed: true,
  };
}

function getConfigForArea(area: InspectionArea) {
  return Object.values(INSPECTION_STEPS).flatMap((step) => step.areas).find((item) => item.area === area) ?? null;
}

const previewVisit: StoreVisitOut = {
  id: -1,
  status: "draft",
  pet_id: -1,
  pet_name: "Mochi",
  store_name: "Cedar Paws Studio",
  store_address: "Vancouver, BC",
  store_email: "hello@cedarpaws.example",
  observations: {},
  overall_note: "",
  handover_note: "",
  overall_professional_impression: "",
  analysis_status: "not_started",
  analysis_results: {},
  analysis_summary: "",
  partner_claimed: false,
  created_at: new Date().toISOString(),
  photos: [],
};

export default function StoreVisitInspection({ previewMode = false }: { previewMode?: boolean }) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const token = searchParams.get("token");
  const previewContext = location.state as { previewPetName?: string; previewBusinessName?: string; previewContactEmail?: string } | null;
  const navigate = useNavigate();
  const [visit, setVisit] = useState<StoreVisitOut | null>(null);
  const [photos, setPhotos] = useState<StoreVisitPhotoOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingArea, setUploadingArea] = useState<string | null>(null);
  const [step, setStep] = useState<number>(1);
  const [overallProfessionalImpression, setOverallProfessionalImpression] = useState<"" | "grade_a" | "grade_b" | "grade_c" | "grade_d">("");
  const [observationTags, setObservationTags] = useState<string[]>([]);
  const [overallNote, setOverallNote] = useState("");
  const [handoverNote, setHandoverNote] = useState("");
  const [reviewPhotoId, setReviewPhotoId] = useState<number | null>(null);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewSubmitted, setPreviewSubmitted] = useState(false);
  const previewPhotoId = useRef(-1);
  const previewObjectUrls = useRef(new Set<string>());

  useEffect(() => () => {
    previewObjectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewObjectUrls.current.clear();
  }, []);

  const loadVisit = useCallback(async () => {
    if (previewMode) {
      setVisit({
        ...previewVisit,
        pet_name: previewContext?.previewPetName || previewVisit.pet_name,
        store_name: previewContext?.previewBusinessName || previewVisit.store_name,
        store_email: previewContext?.previewContactEmail || previewVisit.store_email,
      });
      setPhotos([]);
      setLoading(false);
      return;
    }
    if (!token) return;
    try {
      const result = await getStoreVisit(token);
      if (result.status !== "draft") {
        navigate(`/grooming/check-in/complete?token=${encodeURIComponent(token)}`, { replace: true });
        return;
      }
      setVisit(result);
      setPhotos(result.photos);
      setOverallNote(result.overall_note || "");
      setHandoverNote(result.handover_note || "");
      setOverallProfessionalImpression(result.overall_professional_impression || "");
      const storedTags = result.observations?.observation_tags;
      setObservationTags(Array.isArray(storedTags) ? storedTags : []);
      const firstIncompleteStep = STEP_NUMBERS.find((stepNumber) =>
        INSPECTION_STEPS[stepNumber].areas.some((area) => !result.photos.some((photo) => photo.area === toStoreArea(area.area)))
      );
      setStep(firstIncompleteStep ?? 6);
    } catch {
      setVisit(null);
    }
  }, [navigate, previewContext?.previewBusinessName, previewContext?.previewContactEmail, previewContext?.previewPetName, previewMode, token]);

  useEffect(() => {
    void loadVisit().finally(() => setLoading(false));
  }, [loadVisit]);

  const inspectionPhotos = useMemo(() => photos.map(toInspectionPhoto), [photos]);
  const activePhoto = inspectionPhotos.find((photo) => photo.id === reviewPhotoId) ?? null;
  const activePhotoConfig = activePhoto ? getConfigForArea(activePhoto.area) : null;
  const completedAreas = useMemo(
    () => new Set(photos.map((photo) => photo.area)),
    [photos]
  );
  const completedStepCount = STEP_NUMBERS.filter((stepNumber) =>
    INSPECTION_STEPS[stepNumber].areas.every((area) => completedAreas.has(toStoreArea(area.area)))
  ).length;

  const uploadPhotos = async (area: InspectionArea, files: File[]) => {
    if (files.length === 0) return;
    if (previewMode) {
      const uploaded = files.map((file) => {
        const url = URL.createObjectURL(file);
        previewObjectUrls.current.add(url);
        return {
          id: previewPhotoId.current--,
          area: toStoreArea(area),
          url,
          original_filename: file.name,
          source_mime_type: file.type,
          size_bytes: file.size,
          classification: "normal" as const,
          finding_hints: [],
          description: "",
        };
      });
      setPhotos((current) => [...current, ...uploaded]);
      return;
    }
    if (!token) return;
    const storeArea = toStoreArea(area);
    setUploadingArea(storeArea);
    try {
      const uploaded: StoreVisitPhotoOut[] = [];
      for (const selectedFile of files) {
        const compressed = await compressInspectionImage(selectedFile);
        uploaded.push(await uploadStoreVisitPhoto(token, storeArea, compressed));
      }
      setPhotos((current) => [...current, ...uploaded]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the inspection photo. Please try again.");
    } finally {
      setUploadingArea(null);
    }
  };

  const removePhoto = async (photoId: number) => {
    if (previewMode) {
      const removed = photos.find((photo) => photo.id === photoId);
      if (removed?.url.startsWith("blob:")) {
        URL.revokeObjectURL(removed.url);
        previewObjectUrls.current.delete(removed.url);
      }
      setPhotos((current) => current.filter((photo) => photo.id !== photoId));
      return;
    }
    if (!token) return;
    try {
      await deleteStoreVisitPhoto(token, photoId);
      setPhotos((current) => current.filter((photo) => photo.id !== photoId));
    } catch {
      toast.error("Could not remove the photo.");
    }
  };

  const updatePhoto = async (
    photoId: number,
    classification: InspectionPhotoClassification,
    hints: string[],
    description: string
  ) => {
    if (previewMode) {
      setPhotos((current) => current.map((photo) => photo.id === photoId ? {
        ...photo,
        classification,
        finding_hints: hints,
        description,
      } : photo));
      return;
    }
    if (!token) return;
    setSavingPhoto(true);
    try {
      const saved = await updateStoreVisitPhoto(token, photoId, {
        classification,
        finding_hints: hints,
        description,
      });
      setPhotos((current) => current.map((photo) => photo.id === photoId ? saved : photo));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this photo’s notes.");
    } finally {
      setSavingPhoto(false);
    }
  };

  const updatePhotoDescription = (photoId: number, description: string) => {
    setPhotos((current) => current.map((photo) => photo.id === photoId ? { ...photo, description } : photo));
  };

  const saveObservationTags = async (nextTags: string[]) => {
    setObservationTags(nextTags);
    if (previewMode) return;
    if (!token) return;
    try {
      await updateStoreVisit(token, { observations: { observation_tags: nextTags } });
    } catch {
      toast.error("Could not save these observation tags.");
    }
  };

  const goToNextStep = () => {
    const config = INSPECTION_STEPS[step];
    if (!config) return;
    const missing = config.areas.filter((area) => !photos.some((photo) => photo.area === toStoreArea(area.area)));
    if (missing.length) {
      toast.error(`Add at least one photo for ${missing.map((area) => area.label.replace(/ photo$/i, "")).join(" and ")} before continuing.`);
      return;
    }
    const missingDescription = photos.find((photo) =>
      config.areas.some((area) => photo.area === toStoreArea(area.area))
      && photo.classification === "ai_scan"
      && !photo.description?.trim()
    );
    if (missingDescription) {
      toast.error("Add a short description to each photo selected for AI Check before continuing.");
      return;
    }
    if (step < 5) setStep((current) => current + 1);
    else setStep(6);
  };

  const submit = async () => {
    if (!visit || (!previewMode && !token)) return;
    if (!overallProfessionalImpression) {
      toast.error("Choose your overall professional impression first.");
      setStep(6);
      return;
    }
    const missing = Object.values(INSPECTION_STEPS).flatMap((config) => config.areas)
      .filter((area) => !photos.some((photo) => photo.area === toStoreArea(area.area)));
    if (missing.length) {
      toast.error(`Add a photo for each required area. Still needed: ${missing.map((area) => area.label).join(", ")}.`);
      return;
    }
    if (previewMode) {
      setPreviewSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (!token) return;
    setSubmitting(true);
    try {
      await submitStoreVisit(token, {
        observations: {},
        overall_note: overallNote,
        handover_note: handoverNote,
        overall_professional_impression: overallProfessionalImpression,
        observation_tags: observationTags,
        photos: photos.map((photo) => ({
          id: photo.id,
          classification: photo.classification ?? "normal",
          finding_hints: photo.finding_hints ?? [],
          description: photo.description ?? "",
        })),
      });
      navigate(`/grooming/check-in/complete?token=${encodeURIComponent(token)}`, { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit the grooming report. Please review each step and try again.");
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Spinner /></div>;

  if (previewMode && previewSubmitted) {
    return (
      <main className="mx-auto flex min-h-[60vh] w-full max-w-[720px] flex-col items-center gap-5 px-4 py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-[#E4F1E2] text-[#548454]"><Check className="size-7" /></span>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#6A9B6D]"><PawPrint className="size-4" /> Sample salon handoff</p>
        <h1 className="font-comfortaa text-2xl font-bold text-[#4A3C2A]">Grooming report submitted</h1>
        <p className="max-w-xl text-sm leading-6 text-[#64748B]">This preview shows the completed handoff and the next step for a salon that wants to keep its client and pet records together.</p>
        <section className="w-full rounded-2xl border border-[#D8E8D9] bg-[#F7FBF7] p-5 text-left">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Store className="size-4" /> {visit?.store_name}</p>
          <h2 className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">{visit?.pet_name} · grooming summary</h2>
          <p className="mt-2 text-sm leading-6 text-[#66796A]">{overallProfessionalImpression ? IMPRESSIONS.find(([value]) => value === overallProfessionalImpression)?.[1] : "Professional impression recorded"}. {photos.length} inspection photos and {observationTags.length} observation tags are included in this sample.</p>
          {handoverNote.trim() && <p className="mt-3 rounded-lg bg-white p-3 text-sm leading-5 text-[#526B57]">{handoverNote}</p>}
          <p className="mt-4 rounded-lg border border-dashed border-[#BDD4C0] bg-white px-3 py-2 text-xs leading-5 text-[#718174]">Preview only · Nothing was uploaded, saved, or sent to an AI service.</p>
        </section>
        <div className="w-full rounded-2xl border border-[#D8E8D9] bg-white p-5 text-left">
          <p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Continue as a salon</p>
          <h2 className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">Keep the pets you serve in one workspace</h2>
          <p className="mt-2 text-sm leading-6 text-[#66796A]">Create a salon partner profile to organize client pet records and share local services and promotions.</p>
          <Link to="/partner/onboarding-preview?source=scan" state={{ onboardingPreview: { businessName: visit?.store_name, contactEmail: visit?.store_email } }} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Preview salon setup <ArrowRight className="size-4" /></Link>
        </div>
        <Link to="/partner/preview" className="text-sm font-semibold text-[#3F7652]">Return to salon workspace</Link>
      </main>
    );
  }

  if ((!token && !previewMode) || !visit) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <h2 className="font-comfortaa text-[22px] font-bold text-[#4a3c2a]">This visit link is unavailable</h2>
        <p className="max-w-[380px] text-[14px] text-[#64748B]">Ask the pet owner to create a new store visit QR code.</p>
      </div>
    );
  }

  const stepConfig = step >= 1 && step <= 5 ? INSPECTION_STEPS[step] : null;
  const stepTitle = stepConfig?.title ?? "Notes & report";

  return (
    <main className="min-h-screen bg-[#FAF7F4] pb-28 sm:pb-14">
      <AccountContentContainer className="px-4 pb-6 pt-5 sm:px-6 sm:pt-7">
        {previewMode && (
          <p className="mb-4 rounded-xl border border-[#D4E4D6] bg-[#F1F8F1] px-3.5 py-2.5 text-xs leading-5 text-[#3F6B4D]">
            Preview only · photo changes stay in this browser session. No report is saved and AI analysis is not run.
          </p>
        )}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-comfortaa text-sm font-bold text-[#315B42]">
          <PawPrint className="size-4 shrink-0 text-[#3F7652]" aria-hidden="true" />
          <span>{previewMode ? "Sample salon QR" : "In-store grooming"}</span>
          <span aria-hidden="true" className="text-[#8DA894]">›</span>
          <span>{visit.pet_name}’s report</span>
        </nav>

        <header className="mt-4 rounded-2xl border border-[#DCE7DD] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#4E8060]">
                Step {Math.min(step, 6)} of 6 · {visit.store_name}{previewMode ? " · Preview" : ""}
              </p>
              <h1 className="mt-1 font-comfortaa text-2xl font-bold text-[#315B42]">{stepTitle}</h1>
              <p className="mt-2 text-sm leading-6 text-[#66796A]">
                The same inspection sequence used for At Your Door Grooming.{" "}
                {previewMode
                  ? "Try the photo and note interactions locally; no information is saved."
                  : `Photos and notes will be attached to ${visit.pet_name}’s care record.`}
              </p>
            </div>
            <span className="rounded-full border border-[#D4E4D6] bg-[#EAF4EA] px-3 py-1.5 text-xs font-bold text-[#315B42]">
              {completedStepCount}/5 photo steps complete
            </span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#E7F0E7]">
            <div
              className="h-full rounded-full bg-[#3F7652] transition-all"
              style={{ width: `${(Math.min(step, 6) / 6) * 100}%` }}
            />
          </div>
        </header>

        {stepConfig ? (
          <div className="mt-5 space-y-5">
            {step === 2 ? (
              <section className="rounded-2xl border border-[#DCE7DD] bg-white p-4 shadow-sm sm:p-5">
                <h2 className="font-comfortaa text-base font-semibold text-[#315B42]">Left and right ears — after-grooming photos</h2>
                <p className="mt-1 text-xs text-[#66796A]">Capture both ears in this step, then review and annotate each photo.</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {stepConfig.areas.map((config) => {
                    const areaPhotos = photos.filter((photo) => photo.area === toStoreArea(config.area));
                    return (
                      <div key={config.area} className="rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-3">
                        <h3 className="mb-3 text-sm font-bold text-[#315B42]">{config.label}</h3>
                        <div className="grid grid-cols-2 gap-2">
                          {areaPhotos.map((photo) => (
                            <div key={photo.id} className="relative">
                              <button type="button" onClick={() => setReviewPhotoId(photo.id)} className="block aspect-square w-full overflow-hidden rounded-lg border border-[#D8E8D9]"><img src={photo.url} alt={config.label} className="size-full object-cover" /></button>
                              <button type="button" onClick={() => void removePhoto(photo.id)} className="mt-1 w-full text-left text-xs font-semibold text-[#315B42]">Remove photo</button>
                            </div>
                          ))}
                          <label className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#A7C5AA] bg-white p-2 text-center text-xs font-semibold text-[#315B42] transition-colors hover:border-[#3F7652] ${uploadingArea === toStoreArea(config.area) ? "pointer-events-none opacity-60" : ""}`}>
                            <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple className="sr-only" disabled={uploadingArea === toStoreArea(config.area)} onChange={(event) => { const files = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = ""; void uploadPhotos(config.area, files); }} />
                            <Camera className="size-5 text-[#3F7652]" />{uploadingArea === toStoreArea(config.area) ? "Uploading…" : "Take / add photo"}
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : stepConfig.areas.map((config) => (
              <InspectionAreaSection
                key={config.area}
                config={config}
                tone="green"
                photos={inspectionPhotos.filter((photo) => photo.area === config.area)}
                disabled={uploadingArea === toStoreArea(config.area) || savingPhoto || submitting}
                onFilesSelected={(files) => void uploadPhotos(config.area, files)}
                onRemove={(photo) => void removePhoto(photo.id)}
                onOpen={(photo) => setReviewPhotoId(photo.id)}
              />
            ))}
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DCE7DD] bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-md sm:static sm:rounded-2xl sm:border sm:p-4 sm:shadow-sm">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => setStep((current) => Math.max(1, current - 1))}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-semibold text-[#315B42] transition-colors hover:bg-[#F2F8F2] disabled:cursor-not-allowed disabled:opacity-45 sm:px-5"
                >
                  <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={goToNextStep}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#3F7652] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#315B42] sm:flex-initial sm:px-6"
                >
                  <span>{step === 5 ? "Add Notes & Generate Report" : "Next step"}</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <section className="rounded-2xl border border-[#DCE7DD] bg-white p-5 shadow-sm sm:p-6">
              <h2 className="font-comfortaa text-xl font-bold text-[#315B42]">Overall professional impression</h2>
              <p className="mt-2 text-sm leading-6 text-[#66796A]">This selection and the photo notes help the AI prepare a non-diagnostic grooming report.</p>
              <div className="mt-5 grid gap-3">
                {IMPRESSIONS.map(([value, title, detail]) => {
                  const selected = overallProfessionalImpression === value;
                  return <button key={value} type="button" aria-pressed={selected} onClick={() => setOverallProfessionalImpression(value)} className={`rounded-xl border-2 p-4 text-left transition-colors ${selected ? "border-[#3F7652] bg-[#EAF4EA]" : "border-[#D8E8D9] bg-white hover:bg-[#F7FBF7]"}`}><span className="block font-comfortaa text-sm font-bold text-[#315B42]">{title}</span><span className="mt-1 block text-xs leading-5 text-[#66796A]">{detail}</span></button>;
                })}
              </div>
            </section>
            <section className="rounded-2xl border border-[#DCE7DD] bg-white p-5 shadow-sm sm:p-6">
              <h2 className="font-comfortaa text-base font-bold text-[#315B42]">After-grooming observations</h2>
              <p className="mt-1 text-xs leading-5 text-[#66796A]">Select any behaviour or health alerts noticed during grooming.</p>
              <div className="mt-4 space-y-4">{OBSERVATION_GROUPS.map((group) => <div key={group.label}><p className="mb-2 text-xs font-bold text-[#315B42]">{group.label}</p><div className="flex flex-wrap gap-2">{group.tags.map((tag) => { const selected = observationTags.includes(tag.value); return <button key={tag.value} type="button" aria-pressed={selected} onClick={() => void saveObservationTags(selected ? observationTags.filter((item) => item !== tag.value) : [...observationTags, tag.value])} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${selected ? "border-[#315B42] bg-[#EAF4EA] text-[#315B42]" : "border-[#D8E8D9] text-[#66796A]"}`}>{tag.label}</button>; })}</div></div>)}</div>
              <label className="mt-5 block text-sm font-semibold text-[#315B42]">Note for the grooming report<textarea value={overallNote} onChange={(event) => setOverallNote(event.target.value)} maxLength={5000} rows={4} placeholder="Add a brief note about the grooming service, coat condition, or anything the owner should know." className="mt-2 w-full resize-y rounded-xl border border-[#D8E8D9] p-3 text-sm font-normal outline-none focus:border-[#315B42]" /></label>
              <label className="mt-4 block text-sm font-semibold text-[#315B42]">Handover note for the owner <span className="font-normal text-[#66796A]">(optional)</span><textarea value={handoverNote} onChange={(event) => setHandoverNote(event.target.value)} maxLength={5000} rows={3} placeholder="Care advice or something to keep an eye on after today." className="mt-2 w-full resize-y rounded-xl border border-[#D8E8D9] p-3 text-sm font-normal outline-none focus:border-[#315B42]" /></label>
            </section>
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DCE7DD] bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur-md sm:static sm:rounded-2xl sm:border sm:p-4 sm:shadow-sm">
              <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-semibold text-[#315B42] transition-colors hover:bg-[#F2F8F2] sm:px-5"
                >
                  <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submit()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#3F7652] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#315B42] disabled:opacity-60 sm:flex-initial sm:px-6"
                >
                  {submitting ? <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" /> : <Check className="size-4 shrink-0" aria-hidden="true" />}
                  <span>Submit & Generate Report</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </AccountContentContainer>

      <InspectionPhotoReview
        photos={inspectionPhotos}
        activePhotoId={reviewPhotoId}
        config={activePhotoConfig}
        open={reviewPhotoId !== null}
        onActivePhotoChange={setReviewPhotoId}
        onClose={() => setReviewPhotoId(null)}
        onChange={(photoId, classification, hints, description) => void updatePhoto(photoId, classification, hints, description)}
        onDescriptionChange={updatePhotoDescription}
        onAddPhoto={(files) => { if (activePhoto) void uploadPhotos(activePhoto.area, files); }}
        observationTags={observationTags}
        onObservationTagsChange={(tags) => void saveObservationTags(tags)}
        petName={visit.pet_name}
      />
    </main>
  );
}
