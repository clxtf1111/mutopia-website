import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { BrownOutlineButton, OrangeButton } from "@/components/common";
import { Spinner } from "@/components/common/Spinner";
import {
  deleteStoreVisitPhoto,
  getStoreVisit,
  submitStoreVisit,
  updateStoreVisit,
  uploadStoreVisitPhoto,
  type StoreVisitOut,
  type StoreVisitPhotoOut,
} from "@/lib/api";
import { buildImageUrl } from "@/lib/api";
import { compressInspectionImage } from "@/lib/imageCompression";

const INSPECTION_AREAS = [
  { id: "coat_skin", title: "Coat and skin", prompt: "Check coat condition, matting, redness, dryness, odour, or anything else you noticed." },
  { id: "left_ear", title: "Left ear", prompt: "Note visible redness, odour, discharge, or other observations." },
  { id: "right_ear", title: "Right ear", prompt: "Note visible redness, odour, discharge, or other observations." },
  { id: "left_eye", title: "Left eye", prompt: "Note visible redness, cloudiness, tearing, discharge, or other observations." },
  { id: "right_eye", title: "Right eye", prompt: "Note visible redness, cloudiness, tearing, discharge, or other observations." },
  { id: "nose", title: "Nose", prompt: "Note visible dryness, discharge, irritation, or other observations." },
  { id: "mouth", title: "Mouth and teeth", prompt: "Note visible gum or tooth observations. Do not diagnose." },
  { id: "posture", title: "Posture and body condition", prompt: "Record visible posture or body-condition observations." },
] as const;

type InspectionAreaId = (typeof INSPECTION_AREAS)[number]["id"];
type PhotoMap = Partial<Record<InspectionAreaId, StoreVisitPhotoOut>>;

export default function StoreVisitInspection() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const navigate = useNavigate();
  const [visit, setVisit] = useState<StoreVisitOut | null>(null);
  const [photos, setPhotos] = useState<PhotoMap>({});
  const [observations, setObservations] = useState<Record<string, string>>({});
  const [overallNote, setOverallNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploadingArea, setUploadingArea] = useState<InspectionAreaId | null>(null);
  const [deletingArea, setDeletingArea] = useState<InspectionAreaId | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadVisit = useCallback(async () => {
    if (!token) return;
    try {
      const result = await getStoreVisit(token);
      setVisit(result);
      setPhotos(Object.fromEntries(result.photos.map((photo) => [photo.area, photo])) as PhotoMap);
      setObservations(result.observations || {});
      setOverallNote(result.overall_note || "");
    } catch {
      setVisit(null);
    }
  }, [navigate, token]);

  useEffect(() => {
    loadVisit().finally(() => setLoading(false));
  }, [loadVisit]);

  const completedCount = useMemo(() => Object.keys(photos).length, [photos]);

  const uploadPhoto = async (area: InspectionAreaId, selectedFile: File | undefined) => {
    if (!token || !selectedFile) return;
    setUploadingArea(area);
    try {
      const compressed = await compressInspectionImage(selectedFile);
      const photo = await uploadStoreVisitPhoto(token, area, compressed);
      setPhotos((current) => ({ ...current, [area]: photo }));
    } catch {
      toast.error(`Could not upload the ${INSPECTION_AREAS.find((item) => item.id === area)?.title.toLowerCase()} photo.`);
    } finally {
      setUploadingArea(null);
    }
  };

  const removePhoto = async (area: InspectionAreaId) => {
    if (!token || !photos[area]) return;
    setDeletingArea(area);
    try {
      await deleteStoreVisitPhoto(token, photos[area].id);
      setPhotos((current) => {
        const next = { ...current };
        delete next[area];
        return next;
      });
    } catch {
      toast.error("Could not remove the photo.");
    } finally {
      setDeletingArea(null);
    }
  };

  const saveObservation = async (area: InspectionAreaId) => {
    if (!token) return;
    try {
      await updateStoreVisit(token, { observations: { ...observations, [area]: observations[area] || "" } });
    } catch {
      toast.error("Could not save this observation.");
    }
  };

  const submit = async () => {
    if (!token) return;
    const missing = INSPECTION_AREAS.filter((area) => !photos[area.id]);
    if (missing.length) {
      toast.error(`Add a photo for each area. Still needed: ${missing.map((area) => area.title).join(", ")}.`);
      return;
    }
    setSubmitting(true);
    try {
      await submitStoreVisit(token, { observations, overall_note: overallNote });
      navigate("/grooming/check-in/complete", { replace: true });
    } catch {
      toast.error("Could not submit the report. Please check each required photo and try again.");
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Spinner /></div>;

  if (!token || !visit) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <h2 className="font-comfortaa text-[22px] font-bold text-[#4a3c2a]">This visit link is unavailable</h2>
        <p className="max-w-[380px] text-[14px] text-[#64748B]">Ask the pet owner to create a new store visit QR code.</p>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[800px] flex-col gap-5 px-4 py-8 sm:py-10">
      <header className="flex flex-col gap-2">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#6A9B6D]">In-store grooming report</p>
        <h1 className="font-comfortaa text-[24px] font-bold text-[#4a3c2a]">{visit.pet_name}’s grooming check</h1>
        <p className="text-[14px] text-[#64748B]">
          {visit.store_name} · Add one photo for each area and note what you observed. No account or login is required.
        </p>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#E7EFE5]">
            <div className="h-full rounded-full bg-[#6A9B6D] transition-all" style={{ width: `${(completedCount / INSPECTION_AREAS.length) * 100}%` }} />
          </div>
          <span className="text-[12px] font-medium text-[#64748B]">{completedCount}/{INSPECTION_AREAS.length} photos</span>
        </div>
      </header>

      <div className="grid gap-4">
        {INSPECTION_AREAS.map((area, index) => {
          const photo = photos[area.id];
          const busy = uploadingArea === area.id || deletingArea === area.id;
          return (
            <section key={area.id} className="rounded-[14px] border border-[#E5E7EB] bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-comfortaa text-[16px] font-bold text-[#4a3c2a]">{index + 1}. {area.title}</h2>
                  <p className="mt-1 text-[13px] leading-5 text-[#64748B]">{area.prompt}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${photo ? "bg-[#EAF4E8] text-[#4C7A4E]" : "bg-[#FFF7ED] text-[#A16207]"}`}>
                  {photo ? "Photo added" : "Photo required"}
                </span>
              </div>

              {photo ? (
                <div className="mb-3 flex flex-wrap items-start gap-3">
                  <img src={buildImageUrl(photo.url)} alt={`${area.title} record`} className="h-28 w-28 rounded-[10px] border border-[#E5E7EB] object-cover" />
                  <BrownOutlineButton size="compact" onClick={() => void removePhoto(area.id)} loading={busy}>Remove photo</BrownOutlineButton>
                </div>
              ) : (
                <label className={`mb-3 flex min-h-[96px] cursor-pointer items-center justify-center rounded-[10px] border border-dashed border-[#A9C6A4] bg-[#F7FAF6] px-4 text-center ${busy ? "pointer-events-none opacity-60" : "hover:bg-[#F0F6EE]"}`}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    className="sr-only"
                    disabled={busy}
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = "";
                      void uploadPhoto(area.id, file);
                    }}
                  />
                  <span className="text-[13px] font-medium text-[#527D55]">{busy ? "Uploading photo…" : "Take or upload a photo"}</span>
                </label>
              )}

              <label className="block text-[12px] font-medium text-[#4a3c2a]">
                What did you observe? <span className="font-normal text-[#94A3B8]">(optional)</span>
                <textarea
                  value={observations[area.id] || ""}
                  onChange={(event) => setObservations((current) => ({ ...current, [area.id]: event.target.value }))}
                  onBlur={() => void saveObservation(area.id)}
                  rows={2}
                  placeholder="Describe visible findings or write ‘No concerns noticed.’"
                  className="mt-2 w-full resize-y rounded-[10px] border border-[rgba(0,0,0,0.12)] px-3 py-2.5 text-[14px] font-normal outline-none focus:border-[#82AA7B]"
                />
              </label>
            </section>
          );
        })}
      </div>

      <section className="rounded-[14px] border border-[#E5E7EB] bg-white p-4 shadow-sm sm:p-5">
        <label className="block text-[13px] font-medium text-[#4a3c2a]">
          Grooming summary <span className="font-normal text-[#94A3B8]">(optional)</span>
          <textarea
            value={overallNote}
            onChange={(event) => setOverallNote(event.target.value)}
            rows={4}
            placeholder="Add a short note about today’s grooming service or anything the owner should know."
            className="mt-2 w-full resize-y rounded-[10px] border border-[rgba(0,0,0,0.12)] px-3 py-2.5 text-[14px] font-normal outline-none focus:border-[#82AA7B]"
          />
        </label>
      </section>

      <div className="flex flex-wrap justify-end gap-3 pb-8">
        <BrownOutlineButton onClick={() => navigate(`/grooming/check-in?token=${encodeURIComponent(token)}`)}>Back to salon details</BrownOutlineButton>
        <OrangeButton onClick={() => void submit()} loading={submitting}>Submit grooming report</OrangeButton>
      </div>
    </main>
  );
}
