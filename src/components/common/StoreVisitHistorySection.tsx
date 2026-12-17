import { useEffect, useState } from "react";
import { buildImageUrl, listMyStoreVisits, type StoreVisitOut } from "@/lib/api";

const AREA_LABELS: Record<string, string> = {
  coat_skin: "Coat and skin",
  left_ear: "Left ear",
  right_ear: "Right ear",
  left_eye: "Left eye",
  right_eye: "Right eye",
  nose: "Nose",
  mouth: "Mouth and teeth",
  posture: "Posture and body condition",
};

export function StoreVisitHistorySection({ petId, petName }: { petId: number; petName: string }) {
  const [visits, setVisits] = useState<StoreVisitOut[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    listMyStoreVisits(petId)
      .then((result) => { if (current) setVisits(result); })
      .catch(() => { if (current) setVisits([]); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [petId]);

  return (
    <section className="rounded-[12px] border border-[#E5E7EB] bg-white p-4 shadow-[0px_8px_12px_0px_rgba(0,0,0,0.06)] sm:p-5">
      <div className="mb-4">
        <h2 className="font-['Comfortaa:SemiBold',sans-serif] text-[16px] font-semibold text-[#4A3C2A]">In-Store Grooming History</h2>
        <p className="mt-1 text-[13px] text-[#64748B]">Reports and photos recorded by salons for {petName}.</p>
      </div>

      {loading ? (
        <p className="text-[13px] text-[#64748B]">Loading reports…</p>
      ) : visits.length === 0 ? (
        <p className="rounded-[10px] bg-[#F7FAF6] px-4 py-3 text-[13px] text-[#64748B]">No in-store grooming reports yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {visits.map((visit) => (
            <details key={visit.id} className="group rounded-[10px] border border-[#E8ECE6]">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <span>
                  <span className="block text-[14px] font-semibold text-[#4A3C2A]">{visit.store_name}</span>
                  {visit.store_address && <span className="mt-0.5 block text-[12px] text-[#64748B]">{visit.store_address}</span>}
                </span>
                <span className="flex items-center gap-3 text-[12px] text-[#64748B]">
                  {visit.submitted_at ? new Date(visit.submitted_at).toLocaleDateString() : "Submitted"}
                  <span className="text-[16px] text-[#6A9B6D] group-open:rotate-180">⌄</span>
                </span>
              </summary>
              <div className="border-t border-[#E8ECE6] px-4 py-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {visit.photos.map((photo) => (
                    <article key={photo.id} className="flex gap-3 rounded-[8px] bg-[#FAFBF9] p-2.5">
                      <img src={buildImageUrl(photo.url)} alt={AREA_LABELS[photo.area] || photo.area} className="h-16 w-16 shrink-0 rounded-[7px] object-cover" />
                      <div className="min-w-0">
                        <h3 className="text-[12px] font-semibold text-[#4A3C2A]">{AREA_LABELS[photo.area] || photo.area}</h3>
                        <p className="mt-1 whitespace-pre-wrap text-[12px] leading-5 text-[#64748B]">{visit.observations?.[photo.area] || "No additional observation recorded."}</p>
                      </div>
                    </article>
                  ))}
                </div>
                {visit.overall_note && (
                  <div className="mt-3 rounded-[8px] bg-[#F2F7F0] p-3">
                    <p className="text-[12px] font-semibold text-[#4A3C2A]">Grooming summary</p>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] leading-5 text-[#64748B]">{visit.overall_note}</p>
                  </div>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
