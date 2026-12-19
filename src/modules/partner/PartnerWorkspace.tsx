import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Copy, Gift, Megaphone, PawPrint, Plus, Search, Store, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { createPartnerOffer, getMyPartnerProfile, getPartnerBoostBalance, getPartnerOffers, getPartnerWorkspace, updatePartnerOffer, uploadPartnerOfferImage, type LocalOfferOut, type PartnerBoostBalanceOut, type PartnerOfferCreateIn, type PartnerProfileOut, type PartnerWorkspaceOut } from "@/lib/api";
import OfferAudienceFields from "@/modules/partner/OfferAudienceFields";
import PartnerBoostPurchasePanel from "@/modules/partner/PartnerBoostPurchasePanel";
import PartnerReferralProgress from "@/modules/partner/PartnerReferralProgress";

type Tab = "pets" | "visits" | "offers" | "credits";
const partnerTypeLabels: Record<PartnerProfileOut["partner_type"], string> = {
  salon: "In-store grooming salon",
  independent_groomer: "Independent at-your-door groomer",
  veterinary: "Veterinary clinic",
  daycare: "Daycare",
  boarding: "Boarding",
  training: "Training",
  pet_retail: "Pet retail",
  activity: "Pet activities & events",
  other_service: "Other pet service",
};
const defaultOfferCategory: Record<PartnerProfileOut["partner_type"], string> = {
  salon: "grooming",
  independent_groomer: "grooming",
  veterinary: "medical",
  daycare: "daycare_training",
  boarding: "daycare_training",
  training: "daycare_training",
  pet_retail: "food",
  activity: "activity",
  other_service: "service",
};
const tabItems: Array<{ id: Tab; title: string; icon: typeof PawPrint }> = [
  { id: "pets", title: "Pets & owners", icon: PawPrint },
  { id: "visits", title: "Grooming records", icon: Users },
  { id: "offers", title: "Promotions", icon: Megaphone },
  { id: "credits", title: "Boost Credits", icon: Gift },
];

function localDateTime(value: string) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function localDateTimeInput(value: string | null) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

type SharedCareNotesOut = NonNullable<PartnerWorkspaceOut["customers"][number]["pets"][number]["medical_history"]>;

function SharedCareNotes({ notes }: { notes: SharedCareNotesOut | null }) {
  if (!notes) return null;
  const medicationEntries = Object.entries(notes.current_medications);
  const hasProfileNotes = medicationEntries.length + notes.allergies.length + notes.conditions.length + notes.surgery_history.length > 0 || Boolean(notes.care_restrictions);
  return <section className="mt-3 rounded-lg border border-[#DCE9DC] bg-white p-3" aria-label="Owner-shared care notes">
    <div className="flex items-center justify-between gap-2"><h4 className="text-[11px] font-bold uppercase tracking-wide text-[#416B4A]">Owner-shared care notes</h4><span className="text-[9px] font-semibold text-[#718174]">Owner-controlled access</span></div>
    {hasProfileNotes ? <div className="mt-2 space-y-2 text-[11px] leading-5 text-[#526B57]">
      {medicationEntries.map(([kind, value]) => <p key={kind}><strong>{kind === "oral" ? "Oral medication" : "Topical medication"}:</strong> {value}</p>)}
      {notes.allergies.length > 0 && <p><strong>Allergies:</strong> {notes.allergies.join(", ")}</p>}
      {notes.conditions.length > 0 && <p><strong>Known conditions:</strong> {notes.conditions.join(", ")}</p>}
      {notes.surgery_history.length > 0 && <p><strong>Surgery history:</strong> {notes.surgery_history.join(", ")}</p>}
      {notes.care_restrictions && <p><strong>Care restrictions:</strong> {notes.care_restrictions}</p>}
    </div> : <p className="mt-2 text-[11px] text-[#718174]">No current care profile notes were shared.</p>}
    {notes.medical_visits.length > 0 && <div className="mt-3 border-t border-[#E7EEE7] pt-2"><p className="mb-2 text-[10px] font-bold text-[#58715D]">Medical visit notes</p><div className="space-y-2">{notes.medical_visits.map((visit, index) => <div key={`${visit.visit_date}-${index}`} className="rounded-md bg-[#F7FBF7] p-2 text-[10px] leading-4 text-[#526B57]"><p className="font-semibold">{visit.visit_date} · {visit.reason}</p>{visit.observed_signs && <p className="mt-1"><strong>Observed:</strong> {visit.observed_signs}</p>}{visit.clinic_findings && <p><strong>Findings:</strong> {visit.clinic_findings}</p>}{visit.treatment && <p><strong>Treatment:</strong> {visit.treatment}</p>}{visit.follow_up && <p><strong>Follow-up:</strong> {visit.follow_up}</p>}</div>)}</div></div>}
    <p className="mt-2 text-[9px] leading-4 text-[#879488]">Uploaded documents, photos and costs are not included. Contact the owner with questions.</p>
  </section>;
}

export default function PartnerWorkspace() {
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => searchParams.get("tab") === "credits" ? "credits" : "pets");
  const [profile, setProfile] = useState<PartnerProfileOut | null>(null);
  const [workspace, setWorkspace] = useState<PartnerWorkspaceOut | null>(null);
  const [offers, setOffers] = useState<LocalOfferOut[]>([]);
  const [boost, setBoost] = useState<PartnerBoostBalanceOut | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [discount, setDiscount] = useState("");
  const [offerDescription, setOfferDescription] = useState("");
  const [offerRegion, setOfferRegion] = useState("Metro Vancouver");
  const [offerCategory, setOfferCategory] = useState("grooming");
  const [offerPetType, setOfferPetType] = useState("all");
  const [offerPetBreeds, setOfferPetBreeds] = useState<string[]>([]);
  const [offerPetSizes, setOfferPetSizes] = useState<string[]>([]);
  const [offerPetLifeStages, setOfferPetLifeStages] = useState<string[]>([]);
  const [offerPointsCost, setOfferPointsCost] = useState("0");
  const [offerMinimumSpend, setOfferMinimumSpend] = useState("");
  const [offerClaimLimit, setOfferClaimLimit] = useState("");
  const [editingOfferId, setEditingOfferId] = useState<number | null>(null);
  const [promoted, setPromoted] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [claimCode, setClaimCode] = useState("");
  const isSalonPartner = profile?.partner_type === "salon";

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profileResult, offersResult, boostResult] = await Promise.all([
        getMyPartnerProfile(),
        getPartnerOffers(),
        getPartnerBoostBalance(),
      ]);
      const workspaceResult = profileResult.partner_type === "salon" ? await getPartnerWorkspace(search) : null;
      setProfile(profileResult);
      setOfferCategory(defaultOfferCategory[profileResult.partner_type]);
      setWorkspace(workspaceResult);
      setTab(searchParams.get("tab") === "credits" ? "credits" : profileResult.partner_type === "salon" ? "pets" : "offers");
      setOffers(offersResult.items);
      setBoost(boostResult);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load the partner workspace.");
    } finally {
      setLoading(false);
    }
  }, [search, searchParams]);

  useEffect(() => { void refresh(); }, [refresh]);

  const reportRows = useMemo(() => (workspace?.customers ?? []).flatMap((customer) => customer.pets.flatMap((pet) => pet.visits.map((visit) => ({ customer, pet, visit })))), [workspace]);

  const loadMoreReports = async () => {
    if (!workspace?.has_more || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const nextPage = await getPartnerWorkspace(search, workspace.page + 1);
      setWorkspace((current) => {
        if (!current) return nextPage;
        const customers = new Map(current.customers.map((customer) => [customer.owner_id, {
          ...customer,
          pets: customer.pets.map((pet) => ({ ...pet, visits: [...pet.visits] })),
        }]));
        for (const nextCustomer of nextPage.customers) {
          const currentCustomer = customers.get(nextCustomer.owner_id);
          if (!currentCustomer) {
            customers.set(nextCustomer.owner_id, nextCustomer);
            continue;
          }
          for (const nextPet of nextCustomer.pets) {
            const currentPet = currentCustomer.pets.find((pet) => pet.id === nextPet.id);
            if (!currentPet) currentCustomer.pets.push(nextPet);
            else {
              const visitIds = new Set(currentPet.visits.map((visit) => visit.id));
              currentPet.visits.push(...nextPet.visits.filter((visit) => !visitIds.has(visit.id)));
            }
          }
        }
        return { ...nextPage, customers: Array.from(customers.values()) };
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not load more grooming records.");
    } finally { setLoadingMore(false); }
  };

  const saveOffer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload: PartnerOfferCreateIn = {
        title: offerTitle.trim(),
        description: offerDescription.trim(),
        category: offerCategory,
        discount_label: discount.trim(),
        points_cost: Math.max(0, Math.floor(Number(offerPointsCost) || 0)),
        minimum_spend: offerMinimumSpend.trim() ? Number(offerMinimumSpend) : null,
        region: offerRegion.trim(),
        pet_types: offerPetType === "all" ? [] : [offerPetType],
        pet_breeds: offerPetBreeds,
        pet_sizes: offerPetSizes,
        pet_life_stages: offerPetLifeStages,
        claim_limit: offerClaimLimit.trim() ? Math.floor(Number(offerClaimLimit)) : null,
        starts_at: localDateTime(startsAt),
        ends_at: localDateTime(endsAt),
        status: "live",
        promoted,
      };
      const offer = editingOfferId ? await updatePartnerOffer(editingOfferId, payload) : await createPartnerOffer(payload);
      setOffers((current) => editingOfferId ? current.map((item) => item.id === offer.id ? offer : item) : [offer, ...current]);
      setOfferTitle(""); setDiscount(""); setOfferDescription(""); setOfferPointsCost("0"); setOfferMinimumSpend(""); setOfferPetType("all"); setOfferPetBreeds([]); setOfferPetSizes([]); setOfferPetLifeStages([]);
      setOfferClaimLimit("");
      setEditingOfferId(null);
      setNotice(offer.status === "pending_review" ? "Offer submitted for review. It will appear in Local Offers after approval." : editingOfferId ? "Offer updated." : "Your offer was saved.");
      const credits = await getPartnerBoostBalance();
      setBoost(credits);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not publish this offer.");
    } finally { setSaving(false); }
  };

  const editOffer = (offer: LocalOfferOut) => {
    setEditingOfferId(offer.id);
    setOfferTitle(offer.title);
    setDiscount(offer.discount_label);
    setOfferDescription(offer.description);
    setOfferCategory(offer.category);
    setOfferRegion(offer.region);
    setOfferPetType(offer.pet_types.length === 1 ? offer.pet_types[0] : "all");
    setOfferPetBreeds(offer.pet_breeds);
    setOfferPetSizes(offer.pet_sizes);
    setOfferPetLifeStages(offer.pet_life_stages);
    setOfferPointsCost(String(offer.points_cost));
    setOfferMinimumSpend(offer.minimum_spend ?? "");
    setOfferClaimLimit(offer.claim_limit == null ? "" : String(offer.claim_limit));
    setPromoted(offer.promoted);
    setStartsAt(localDateTimeInput(offer.starts_at));
    setEndsAt(localDateTimeInput(offer.ends_at));
    setError("");
    setNotice("Editing this offer. Changes to a live offer must be reviewed before they appear to customers.");
  };

  const cancelOfferEdit = () => {
    setEditingOfferId(null);
    setOfferTitle(""); setDiscount(""); setOfferDescription(""); setOfferPointsCost("0"); setOfferMinimumSpend(""); setOfferClaimLimit("");
    setOfferRegion("Metro Vancouver"); setOfferCategory("grooming"); setOfferPetType("all"); setOfferPetBreeds([]); setOfferPetSizes([]); setOfferPetLifeStages([]);
    setStartsAt(""); setEndsAt(""); setPromoted(false); setNotice("");
  };

  const uploadOfferImage = async (offerId: number, file?: File) => {
    if (!file) return;
    setSaving(true); setError("");
    try {
      const updated = await uploadPartnerOfferImage(offerId, file);
      setOffers((current) => current.map((offer) => offer.id === updated.id ? updated : offer));
      setNotice(updated.status === "pending_review" ? "Image updated; the offer was sent for review." : "Offer image updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not upload the offer image.");
    } finally { setSaving(false); }
  };

  const toggleOffer = async (offer: LocalOfferOut) => {
    if (!offer.metrics) return;
    setSaving(true); setError("");
    try {
      const nextStatus = offer.status === "live" ? "paused" : "live";
      const updated = await updatePartnerOffer(offer.id, {
        title: offer.title,
        description: offer.description,
        category: offer.category,
        discount_label: offer.discount_label,
        minimum_spend: offer.minimum_spend ? Number(offer.minimum_spend) : null,
        points_cost: offer.points_cost,
        region: offer.region,
        pet_types: offer.pet_types,
        pet_breeds: offer.pet_breeds,
        pet_sizes: offer.pet_sizes,
        pet_life_stages: offer.pet_life_stages,
        claim_limit: offer.claim_limit ?? null,
        starts_at: offer.starts_at,
        ends_at: offer.ends_at,
        status: nextStatus,
        promoted: offer.promoted,
      });
      setOffers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(nextStatus === "paused" ? "Offer paused." : updated.status === "pending_review" ? "Offer resubmitted for review." : "Offer is live again.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update this offer.");
    } finally { setSaving(false); }
  };

  const copyInvite = async (target: "pet-parent" | "partner") => {
    if (!profile?.invite_code) return;
    const invitation = target === "partner"
      ? `${window.location.origin}/partner/join?partner_invite_code=${encodeURIComponent(profile.invite_code)}`
      : `${window.location.origin}/?partner_invite_code=${encodeURIComponent(profile.invite_code)}`;
    try {
      await navigator.clipboard.writeText(invitation);
      setNotice(target === "partner" ? "Partner invite link copied." : "Pet-parent invite link copied.");
    } catch {
      setNotice(`Partner invite code: ${profile.invite_code}`);
    }
  };

  const redeemCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!claimCode.trim()) return;
    setSaving(true); setError("");
    try {
      const result = await (await import("@/lib/api")).redeemPartnerOfferCode(claimCode.trim());
      setNotice(`${result.offer_title} marked as redeemed.`);
      setClaimCode("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not redeem the offer code.");
    } finally { setSaving(false); }
  };

  return (
    <div className="pet-care-theme min-h-full w-full">
      <AccountContentContainer className="px-5 pb-10 pt-6 sm:px-6">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div><p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[.13em] text-[#4E8060]"><Store className="size-4" /> {profile ? partnerTypeLabels[profile.partner_type] : "Partner workspace"}</p><h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-3xl">{profile?.business_name || "Your partner account"}</h1><p className="mt-2 text-sm leading-6 text-[#66796A]">{isSalonPartner ? "Pet profiles and grooming delivery records shared with your salon, plus local offers for pet families." : "Publish local offers and use Partner Boost Credits to reach nearby pet families."}</p></div>
          <div className="flex flex-wrap gap-2"><Link to="/account/dashboard" className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-xs font-bold text-[#3F7652]">Pet-parent account</Link>{profile && profile.partner_type !== "independent_groomer" && <Link to={`/partner/setup?partner_type=${profile.partner_type}`} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-xs font-bold text-[#3F7652]">Edit business profile</Link>}{isSalonPartner && <Link to="/grooming/store-qr" className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-xs font-bold text-[#3F7652]">Open salon QR <ArrowRight className="size-4" /></Link>}</div>
        </header>
        {notice && <p role="status" className="mb-4 rounded-lg bg-[#F1F8F1] px-4 py-3 text-sm text-[#416B4A]">{notice}</p>}
        {error && <div className="mb-4 rounded-lg bg-[#FFF5F1] px-4 py-3 text-sm text-[#9B4E35]"><p role="alert">{error}</p>{error.toLowerCase().includes("partner profile") && <Link to="/partner/join" className="mt-2 inline-flex font-bold text-[#3F7652]">Set up a partner account <ArrowRight className="ml-1 size-4" /></Link>}</div>}
        <nav className="mb-5 flex gap-2 overflow-x-auto border-b border-[#E3ECE3] pb-2" aria-label="Partner workspace sections">{tabItems.filter((item) => isSalonPartner || (item.id === "offers" || item.id === "credits")).map(({ id, title, icon: Icon }) => <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold ${tab === id ? "bg-[#EAF4EA] text-[#315B42]" : "text-[#66796A] hover:bg-[#F7FBF7]"}`}><Icon className="size-4" />{title}</button>)}</nav>
        {loading ? <p className="rounded-xl bg-white p-8 text-center text-sm text-[#718174]">Loading your workspace…</p> : <>
          {isSalonPartner && tab === "pets" && <section className="space-y-4">
            <label className="relative block max-w-md"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7A9080]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a pet, owner or email" className="w-full rounded-lg border border-[#D8E8D9] py-2.5 pl-9 pr-3 text-sm" /></label>
            {workspace?.customers.length ? workspace.customers.map((customer) => <article key={customer.owner_id} className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-comfortaa text-base font-bold text-[#315B42]">{customer.owner_name}</h2><p className="mt-1 text-xs text-[#718174]">{customer.owner_email}</p></div><span className="rounded-full bg-[#F1F8F1] px-3 py-1 text-[10px] font-bold text-[#58715D]">{customer.pets.length} pets shared with your salon</span></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{customer.pets.map((pet) => <div key={pet.id} className="rounded-xl border border-[#E7EEE7] bg-[#FBFDFB] p-4">
                <div className="flex items-start justify-between gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{pet.name}</h3><span className="text-[10px] text-[#718174]">{pet.breed || pet.pet_type}</span></div>
                <p className="mt-1 text-xs text-[#718174]">{pet.gender}{pet.birthday ? ` · Born ${pet.birthday}` : ""}{pet.weight_value ? ` · ${pet.weight_value} ${pet.weight_unit}` : ""}</p>
                <p className="mt-3 text-xs font-semibold text-[#45634D]">{pet.visits.length} grooming {pet.visits.length === 1 ? "record" : "records"}</p>
                {pet.visits.slice(0, 2).map((visit) => <p key={visit.id} className="mt-1 text-[11px] leading-5 text-[#66796A]">{visit.visit_date} · {visit.analysis_status === "succeeded" ? "AI summary ready" : "Report submitted"}</p>)}
                <SharedCareNotes notes={pet.medical_history} />
              </div>)}</div>
            </article>) : <div className="rounded-2xl border border-dashed border-[#CFE0D0] bg-white p-8 text-center"><PawPrint className="mx-auto size-7 text-[#6B9573]" /><h2 className="mt-3 font-comfortaa font-bold text-[#315B42]">No grooming customers yet</h2><p className="mt-2 text-sm text-[#718174]">Reports linked to your salon will create pet profiles here.</p></div>}
          </section>}

          {isSalonPartner && tab === "visits" && <section className="space-y-3">{reportRows.length ? reportRows.map(({ customer, pet, visit }) => <article key={visit.id} className="rounded-xl border border-[#D8E8D9] bg-white p-4"><div className="flex flex-wrap justify-between gap-2"><div><h2 className="font-comfortaa text-sm font-bold text-[#315B42]">{pet.name} · {visit.visit_date}</h2><p className="mt-1 text-xs text-[#718174]">{customer.owner_name} · {customer.owner_email}</p></div><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#58715D]">{visit.analysis_status === "succeeded" ? "AI summary ready" : visit.analysis_status}</span></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#526B57]">{visit.analysis_summary || visit.handover_note || visit.overall_note || "Grooming report submitted."}</p><div className="mt-3 grid grid-cols-3 gap-2">{visit.photos.slice(0, 6).map((photo, index) => <img key={`${visit.id}-${photo.area}-${index}`} src={photo.url} alt={`${pet.name} ${photo.area}`} className="aspect-square w-full rounded-lg object-cover" />)}</div></article>) : <p className="rounded-xl bg-white p-8 text-center text-sm text-[#718174]">Submitted grooming reports will appear here.</p>}</section>}

          {isSalonPartner && (tab === "pets" || tab === "visits") && workspace?.has_more && <div className="mt-4 flex justify-center"><button type="button" onClick={() => void loadMoreReports()} disabled={loadingMore} className="rounded-lg border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-bold text-[#3F7652] disabled:opacity-60">{loadingMore ? "Loading…" : `Load more records (${Math.max(0, workspace.total_reports - reportRows.length)} remaining)`}</button></div>}

          {tab === "offers" && <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"><form onSubmit={(event) => void saveOffer(event)} className="space-y-3 rounded-2xl border border-[#D8E8D9] bg-white p-4 sm:p-5"><div><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">{editingOfferId ? "Edit local offer" : "Publish a local offer"}</h2><p className="mt-1 text-xs leading-5 text-[#718174]">Choose the service, item or pet type this offer suits. Health history is not used for targeting.</p></div><label className="block text-xs font-semibold text-[#58715D]">Offer title<input required maxLength={120} value={offerTitle} onChange={(event) => setOfferTitle(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-[#58715D]">Discount or offer<input required maxLength={80} value={discount} onChange={(event) => setDiscount(event.target.value)} placeholder="$5 off or 10% off" className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><label className="block text-xs font-semibold text-[#58715D]">Category<select value={offerCategory} onChange={(event) => setOfferCategory(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal"><option value="grooming">Grooming service</option><option value="medical">Veterinary & medical</option><option value="daycare_training">Daycare, boarding & training</option><option value="food">Food & treats</option><option value="supplies">Supplies</option><option value="activity">Event or activity</option><option value="service">Other service</option></select></label><div className="sm:col-span-2"><OfferAudienceFields petType={offerPetType} onPetTypeChange={(value) => { setOfferPetType(value); setOfferPetBreeds([]); if (value === "other") setOfferPetSizes([]); }} breeds={offerPetBreeds} onBreedsChange={setOfferPetBreeds} sizes={offerPetSizes} onSizesChange={setOfferPetSizes} lifeStages={offerPetLifeStages} onLifeStagesChange={setOfferPetLifeStages} /></div><label className="block text-xs font-semibold text-[#58715D]">Local area<input maxLength={120} value={offerRegion} onChange={(event) => setOfferRegion(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><label className="block text-xs font-semibold text-[#58715D]">Paw Points to redeem<input type="number" min="0" step="1" value={offerPointsCost} onChange={(event) => setOfferPointsCost(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label></div><label className="block text-xs font-semibold text-[#58715D]">Claim limit (optional)<input type="number" min="1" max="1000000" value={offerClaimLimit} onChange={(event) => setOfferClaimLimit(event.target.value)} placeholder="Unlimited" className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><label className="block text-xs font-semibold text-[#58715D]">Minimum spend<input type="number" min="0" step="0.01" value={offerMinimumSpend} onChange={(event) => setOfferMinimumSpend(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><label className="block text-xs font-semibold text-[#58715D]">Offer details<textarea rows={3} maxLength={4000} value={offerDescription} onChange={(event) => setOfferDescription(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-[#58715D]">Starts<input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><label className="block text-xs font-semibold text-[#58715D]">Ends<input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label></div><label className="flex items-start gap-2 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#526B57]"><input type="checkbox" checked={promoted} onChange={(event) => setPromoted(event.target.checked)} className="mt-0.5" />Promote this offer using Boost Credits ({boost?.balance ?? 0} available)</label><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving…" : editingOfferId ? "Save changes" : "Publish offer"}</button>{editingOfferId && <button type="button" onClick={cancelOfferEdit} className="ml-2 rounded-lg border border-[#D8E8D9] px-4 py-2.5 text-sm font-bold text-[#58715D]">Cancel edit</button>}</form><div className="space-y-3">{offers.length ? offers.map((offer) => <article key={offer.id} className="rounded-xl border border-[#D8E8D9] bg-white p-4">{offer.image_url && <img src={offer.image_url} alt="" className="mb-3 aspect-[16/7] w-full rounded-lg object-cover" />}<div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{offer.title}</h3><span className="rounded-full bg-[#F1F8F1] px-2 py-1 text-[10px] font-bold uppercase text-[#58715D]">{offer.status.replace("_", " ")}</span></div><p className="mt-1 text-xs font-semibold text-[#4E8060]">{offer.discount_label}{offer.points_cost ? ` · ${offer.points_cost} Paw Points` : " · Free to save"}</p><p className="mt-2 text-xs leading-5 text-[#66796A]">{offer.metrics?.unique_reach ?? 0} unique reach · {offer.metrics?.claims ?? 0} claimed · {offer.metrics?.redemptions ?? 0} redeemed</p>{offer.claim_limit != null && <p className="mt-1 text-xs font-semibold text-[#58715D]">Claim limit: {offer.claim_limit} · {offer.remaining_claims ?? 0} left</p>}{offer.moderation_note && <p className="mt-1 max-w-md text-xs text-[#9B4E35]">Review note: {offer.moderation_note}</p>}</div><button type="button" onClick={() => editOffer(offer)} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">Edit</button><label className="inline-flex cursor-pointer items-center rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">{offer.image_url ? "Replace image" : "Upload image"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => void uploadOfferImage(offer.id, event.currentTarget.files?.[0])} className="sr-only" /></label><button type="button" onClick={() => void toggleOffer(offer)} disabled={saving || offer.status === "ended" || offer.status === "pending_review"} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652] disabled:opacity-50">{offer.status === "pending_review" ? "Under review" : offer.status === "rejected" ? "Resubmit" : offer.status === "paused" ? "Resume" : offer.status === "live" ? "Pause" : "Submit for review"}</button></div></article>) : <p className="rounded-xl border border-dashed border-[#D8E8D9] bg-white p-6 text-center text-sm text-[#718174]">Your published offers will appear here.</p>}</div></section>}

          {tab === "credits" && <section className="grid gap-4 lg:grid-cols-2"><article className="space-y-4 rounded-2xl border border-[#D8E8D9] bg-white p-5"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Gift className="size-4" /> Partner Boost Credits</p><p className="mt-3 font-comfortaa text-3xl font-bold text-[#315B42]">{boost?.balance ?? 0}</p><p className="mt-2 text-sm leading-6 text-[#66796A]">1 credit = one qualified, unique pet-parent account seeing a promoted offer. The same person and offer count once per 30 days.</p><div className="mt-4 rounded-xl bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]">{isSalonPartner ? "Grooming partners earn credits from verified service reports; all partner types can earn from referrals." : "Earn 50 credits after a customer redeems your first offer, then 5 credits for each later verified redemption (up to 20 per month)."}</div><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void copyInvite("pet-parent")} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]"><Copy className="size-4" />Invite a pet parent</button><button type="button" onClick={() => void copyInvite("partner")} className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]"><Copy className="size-4" />Invite a partner</button></div></div><PartnerBoostPurchasePanel balance={boost} onPaid={async () => setBoost(await getPartnerBoostBalance())} /><PartnerReferralProgress theme="green" /></article><div className="space-y-3">{boost?.items.map((item) => <article key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-[#E7EEE7] bg-white p-3"><span className="text-xs text-[#66796A]">{item.description}<span className="mt-1 block text-[10px] text-[#829184]">{new Date(item.created_at).toLocaleDateString()}</span></span><strong className={item.credits_delta > 0 ? "text-xs text-[#3F7652]" : "text-xs text-[#9B4E35]"}>{item.credits_delta > 0 ? "+" : ""}{item.credits_delta}</strong></article>)}<form onSubmit={(event) => void redeemCode(event)} className="rounded-xl border border-[#D8E8D9] bg-white p-4"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">Redeem a customer’s coupon</h3><div className="mt-3 flex gap-2"><input value={claimCode} onChange={(event) => setClaimCode(event.target.value)} placeholder="Coupon code" className="min-w-0 flex-1 rounded-lg border border-[#D8E8D9] px-3 py-2 text-sm" /><button disabled={saving} className="rounded-lg bg-[#3F7652] px-3 py-2 text-xs font-bold text-white">Redeem</button></div></form></div></section>}
        </>}
      </AccountContentContainer>
    </div>
  );
}
