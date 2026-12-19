import { useEffect, useState } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { getPetCareSharing, updatePetCareSharing, type PetCareSharingOut } from "@/lib/api";

export default function PetCareSharingSection({ petId, petName }: { petId: number; petName: string }) {
  const [data, setData] = useState<PetCareSharingOut | null>(null);
  const [draft, setDraft] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getPetCareSharing(petId)
      .then((result) => {
        if (!active) return;
        setData(result);
        setDraft(Object.fromEntries(result.partners.map((partner) => [partner.partner_id, partner.shared])));
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load sharing settings.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [petId]);

  async function save(partnerId: number) {
    const allow = Boolean(draft[partnerId]);
    setSavingId(partnerId);
    setError("");
    setNotice("");
    try {
      await updatePetCareSharing(petId, partnerId, allow);
      setData((current) => current ? {
        ...current,
        partners: current.partners.map((partner) => partner.partner_id === partnerId ? { ...partner, shared: allow, updated_at: new Date().toISOString() } : partner),
      } : current);
      setNotice(allow ? "Care notes are now shared with this salon." : "Access has been revoked for this salon.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this sharing change.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="mt-7 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="care-sharing-title">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#3F7652]"><LockKeyhole className="size-4" aria-hidden="true" /></span>
        <div>
          <h2 id="care-sharing-title" className="font-comfortaa text-base font-bold text-[#315B42]">Share care notes with a salon</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#66796A]">Choose separately for {petName}. A salon appears here after it links a completed grooming report to this pet. Scanning a QR code does not grant access.</p>
        </div>
      </div>
      <div className="mt-4 rounded-xl bg-[#F7FBF7] p-3 text-xs leading-5 text-[#58715D]">When enabled, the selected salon can see current medication names, allergies, known conditions, surgery history, care restrictions, and your saved medical visit notes. Uploaded documents, photos, and recorded costs are excluded. You can revoke future access at any time; information already viewed or copied cannot be recalled.</div>
      {error && <p role="alert" className="mt-3 rounded-lg bg-[#FFF5F1] px-3 py-2 text-sm text-[#9B4E35]">{error}</p>}
      {notice && <p role="status" className="mt-3 flex items-center gap-2 rounded-lg bg-[#F1F8F1] px-3 py-2 text-sm text-[#416B4A]"><ShieldCheck className="size-4" aria-hidden="true" />{notice}</p>}
      {loading ? <p className="mt-4 rounded-xl bg-[#F7FBF7] p-4 text-center text-sm text-[#718174]">Loading sharing settings…</p> : data?.partners.length ? <div className="mt-4 space-y-3">{data.partners.map((partner) => {
        const currentValue = partner.shared;
        const nextValue = draft[partner.partner_id] ?? currentValue;
        const dirty = nextValue !== currentValue;
        return <article key={partner.partner_id} className="flex flex-col gap-3 rounded-xl border border-[#E7EEE7] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h3 className="text-sm font-bold text-[#315B42]">{partner.business_name}</h3><p className="mt-1 text-xs text-[#718174]">{currentValue ? "Access is on" : "Access is off"}</p></div>
          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#526B57]"><input type="checkbox" checked={nextValue} onChange={(event) => setDraft((current) => ({ ...current, [partner.partner_id]: event.target.checked }))} />Share care notes</label>
            <button type="button" onClick={() => void save(partner.partner_id)} disabled={!dirty || savingId !== null} className="rounded-lg bg-[#3F7652] px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-45">{savingId === partner.partner_id ? "Saving…" : "Save"}</button>
          </div>
        </article>;
      })}</div> : !loading && <div className="mt-4 rounded-xl border border-dashed border-[#D8E8D9] bg-[#F9FCF9] p-4 text-sm leading-6 text-[#718174]">No linked salon reports for {petName} yet. After a salon submits and links a report, you can choose whether to share these care notes.</div>}
    </section>
  );
}
