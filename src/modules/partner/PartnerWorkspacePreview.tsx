import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, ChevronRight, CircleUserRound, FileHeart, Gift, MapPin, Megaphone, PawPrint, Plus, QrCode, Search, Scissors, Store, Users, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { readPreviewPartnerOffers, savePreviewPartnerOffers, type PreviewPartnerOfferKind, type PreviewPartnerOfferStatus } from "@/lib/previewPartnerOffers";

type Tab = "pets" | "visits" | "offers" | "points";
type PetVisit = { date: string; provider: string; kind: string; source: "This salon" | "Owner-shared provider"; detail: string };
type PetRecord = { id: string; name: string; owner: string; email: string; phone: string; chip: string; breed: string; age: string; sex: string; weight: string; visits: PetVisit[] };
type OfferStatus = PreviewPartnerOfferStatus;
type OfferKind = PreviewPartnerOfferKind;
type OfferDraft = { id: string; kind: OfferKind; title: string; discount: string; pointsCost?: number | null; description: string; audience: string; region: string; startsOn: string; endsOn: string; terms: string; status: OfferStatus };

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

const samplePets: PetRecord[] = [
  {
    id: "milo", name: "Milo", owner: "Rita Chen", email: "rita@example.com", phone: "604-555-0142", chip: "982 000 481 225 701", breed: "Miniature Poodle", age: "4 years", sex: "Male · neutered", weight: "7.8 kg",
    visits: [
      { date: "Nov 27, 2026", provider: "Cedar Paws Studio", kind: "In-store grooming", source: "This salon", detail: "Coat, ears, paws, photos and aftercare" },
      { date: "Oct 16, 2026", provider: "Maple Mobile Grooming", kind: "Mobile grooming", source: "Owner-shared provider", detail: "Shared by Rita · coat and skin notes" },
    ],
  },
  {
    id: "mochi", name: "Mochi", owner: "Rita Chen", email: "rita@example.com", phone: "604-555-0142", chip: "982 000 481 225 844", breed: "Domestic Shorthair", age: "2 years", sex: "Female · spayed", weight: "4.2 kg",
    visits: [{ date: "Nov 20, 2026", provider: "Cedar Paws Studio", kind: "In-store grooming", source: "This salon", detail: "Bath, nails and handling notes" }],
  },
  {
    id: "poppy", name: "Poppy", owner: "Sarah Lo", email: "sarah@example.com", phone: "604-555-0199", chip: "982 000 481 226 105", breed: "Golden Retriever", age: "8 years", sex: "Female · spayed", weight: "29 kg",
    visits: [{ date: "Nov 25, 2026", provider: "Cedar Paws Studio", kind: "In-store grooming", source: "This salon", detail: "Senior-pet check and gentle drying" }],
  },
];

const navItems: { id: Tab; title: string; icon: typeof PawPrint }[] = [
  { id: "pets", title: "Pets & owners", icon: PawPrint },
  { id: "visits", title: "Visit records", icon: FileHeart },
  { id: "offers", title: "Promotions", icon: Megaphone },
  { id: "points", title: "Boost credits", icon: Gift },
];

function PreviewBadge() {
  return <span className="rounded-full border border-[#D8E8D9] bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">Sample preview</span>;
}

function VisitSource({ source }: { source: PetVisit["source"] }) {
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${source === "This salon" ? "bg-[#EAF4EA] text-[#416B4A]" : "bg-[#F3F6F3] text-[#68776A]"}`}>{source}</span>;
}

export default function PartnerWorkspacePreview() {
  const location = useLocation();
  const navigate = useNavigate();
  const onboardingState = location.state as { onboardingPreview?: { businessName?: string; contactEmail?: string }; accountPath?: "existing" | "new" } | null;
  const workspaceName = onboardingState?.onboardingPreview?.businessName?.trim() || "Cedar Paws Studio";
  const [tab, setTab] = useState<Tab>("pets");
  const [search, setSearch] = useState("");
  const [selectedPetId, setSelectedPetId] = useState("milo");
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [offerKind, setOfferKind] = useState<OfferKind>("Service");
  const [title, setTitle] = useState("");
  const [discount, setDiscount] = useState("");
  const [pointsRedemptionEnabled, setPointsRedemptionEnabled] = useState(false);
  const [pointsCost, setPointsCost] = useState("100");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState("All pets");
  const [region, setRegion] = useState("Vancouver");
  const [startsOn, setStartsOn] = useState(localDate);
  const [endsOn, setEndsOn] = useState("");
  const [terms, setTerms] = useState("");
  const [offerFormError, setOfferFormError] = useState("");
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerPreview, setOfferPreview] = useState<OfferDraft | null>(null);
  const [offerStatusFilter, setOfferStatusFilter] = useState<OfferStatus | "All">("All");
  const [pointsNoticeOpen, setPointsNoticeOpen] = useState(false);
  const [sampleCreditBalance, setSampleCreditBalance] = useState(120);
  const [boostOfferId, setBoostOfferId] = useState("sample-1");
  const [boostCredits, setBoostCredits] = useState("20");
  const [boostError, setBoostError] = useState("");
  const [boostedPromotions, setBoostedPromotions] = useState<Array<{ id: string; offerId: string; title: string; credits: number }>>([]);
  const [invitePreviewOpen, setInvitePreviewOpen] = useState(false);
  const [selectedVisitRecord, setSelectedVisitRecord] = useState<{ pet: PetRecord; visit: PetVisit } | null>(null);
  const [offers, setOffers] = useState<OfferDraft[]>(() => {
    const storedOffers = readPreviewPartnerOffers()
      .filter((offer) => offer.businessName === workspaceName)
      .map(({ businessName: _businessName, ...offer }) => offer);
    return [{ id: "sample-1", kind: "Service", title: "First visit coat-care package", discount: "10% off", pointsCost: null, description: "A gentle wash, brush-out, and coat check for a first salon visit.", audience: "Dogs · All sizes", region: "Vancouver", startsOn: "2026-12-01", endsOn: "2026-12-31", terms: "One offer per household. Show before service begins.", status: "Live" }, ...storedOffers];
  });

  useEffect(() => {
    savePreviewPartnerOffers(workspaceName, offers.filter((offer) => offer.id !== "sample-1"));
  }, [offers, workspaceName]);

  const filteredPets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return samplePets;
    return samplePets.filter((pet) => [pet.name, pet.owner, pet.email, pet.phone, pet.chip].some((value) => value.toLowerCase().includes(q)));
  }, [search]);
  const selectedPet = samplePets.find((pet) => pet.id === selectedPetId) ?? samplePets[0];
  const previewToday = localDate();
  const offersWithStatus = offers.map((offer) => ({
    ...offer,
    displayStatus: offer.endsOn && offer.endsOn < previewToday
      ? "Expired" as const
      : offer.status === "Live" && offer.startsOn && offer.startsOn > previewToday
        ? "Scheduled" as const
        : offer.status,
  }));
  const boostableOffers = offersWithStatus.filter((offer) => offer.displayStatus === "Live");
  const selectedBoostOffer = boostableOffers.find((offer) => offer.id === boostOfferId) ?? boostableOffers[0] ?? null;
  const saveBoostPreview = () => {
    const amount = Number(boostCredits);
    if (!selectedBoostOffer) {
      setBoostError("Add or publish a live offer in this preview before boosting it.");
      return;
    }
    if (!Number.isInteger(amount) || amount < 1) {
      setBoostError("Enter a whole number of credits greater than zero.");
      return;
    }
    if (amount > sampleCreditBalance) {
      setBoostError(`The sample balance is ${sampleCreditBalance} credits.`);
      return;
    }
    setSampleCreditBalance((balance) => balance - amount);
    setBoostedPromotions((items) => [...items, { id: `${Date.now()}`, offerId: selectedBoostOffer.id, title: selectedBoostOffer.title, credits: amount }]);
    setBoostError("");
    setPointsNoticeOpen(false);
  };
  const startHandoffPreview = () => navigate("/preview/salon-handoff", {
    state: {
      previewPetName: selectedPet.name,
      previewBusinessName: workspaceName,
      previewContactEmail: onboardingState?.onboardingPreview?.contactEmail,
    },
  });

  const saveOffer = (status: OfferStatus = "Draft") => {
    if (!title.trim() || !discount.trim() || !description.trim() || !region.trim() || !startsOn || !endsOn) {
      setOfferFormError("Add a title, offer value, description, area, and start and end dates.");
      return;
    }
    if (pointsRedemptionEnabled && (!/^\d+$/.test(pointsCost) || Number(pointsCost) < 1)) {
      setOfferFormError("Enter a whole number of Paw Points greater than zero.");
      return;
    }
    if (startsOn && endsOn && endsOn < startsOn) {
      setOfferFormError("The end date must be on or after the start date.");
      return;
    }
    setOfferFormError("");
    setOffers((items) => editingOfferId
      ? items.map((offer) => offer.id === editingOfferId ? { ...offer, kind: offerKind, title: title.trim(), discount: discount.trim(), pointsCost: pointsRedemptionEnabled ? Number(pointsCost) : null, description: description.trim(), audience, region: region.trim() || "Area to set", startsOn, endsOn, terms: terms.trim(), status } : offer)
      : [{ id: `${Date.now()}`, kind: offerKind, title: title.trim(), discount: discount.trim(), pointsCost: pointsRedemptionEnabled ? Number(pointsCost) : null, description: description.trim(), audience, region: region.trim() || "Area to set", startsOn, endsOn, terms: terms.trim(), status }, ...items]);
    resetOfferForm();
    setTab("offers");
  };

  const resetOfferForm = () => {
    setOfferKind("Service"); setTitle(""); setDiscount(""); setPointsRedemptionEnabled(false); setPointsCost("100"); setDescription(""); setAudience("All pets"); setRegion("Vancouver"); setStartsOn(localDate()); setEndsOn(""); setTerms(""); setOfferFormError(""); setEditingOfferId(null); setShowOfferForm(false);
  };

  const submitOfferDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveOffer("Draft");
  };

  const editOffer = (offer: OfferDraft) => {
    setEditingOfferId(offer.id);
    setOfferKind(offer.kind);
    setTitle(offer.title);
    setDiscount(offer.discount);
    setPointsRedemptionEnabled(Boolean(offer.pointsCost));
    setPointsCost(String(offer.pointsCost || 100));
    setDescription(offer.description);
    setAudience(offer.audience);
    setRegion(offer.region);
    setStartsOn(offer.startsOn);
    setEndsOn(offer.endsOn);
    setTerms(offer.terms);
    setOfferFormError("");
    setShowOfferForm(true);
  };

  const previewCurrentOffer = () => setOfferPreview({
    id: editingOfferId ?? "draft-preview",
    kind: offerKind,
    title: title.trim() || "Your promotion title",
    discount: discount.trim() || "Offer value",
    pointsCost: pointsRedemptionEnabled ? Number(pointsCost) : null,
    description: description.trim() || "Add a short description of the offer.",
    audience,
    region: region.trim() || "Area to set",
    startsOn,
    endsOn,
    terms: terms.trim(),
    status: "Draft",
  });

  return (
    <div className="min-h-[70vh] bg-[#F4F8F4] px-4 pb-24 pt-6 sm:px-6 sm:pb-8 sm:pt-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4E8060]"><Store className="size-4" aria-hidden="true" /> Partner workspace · In-store grooming salon</p>
            <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-3xl">{workspaceName}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Pet profiles and promotions for your salon. Complete a grooming summary when the owner collects their pet.</p>
            {onboardingState?.onboardingPreview?.contactEmail && <p className="mt-2 text-xs text-[#718174]">Salon contact · {onboardingState.onboardingPreview.contactEmail}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2"><PreviewBadge /><Link to="/partner/join" className="inline-flex items-center gap-1 rounded-lg border border-[#CFE3D2] bg-white px-3 py-2 text-xs font-bold text-[#3F7652] hover:bg-[#F7FBF7]">Change partner type <ChevronRight className="size-3.5" /></Link></div>
        </div>

        <div className="mb-5 grid gap-3 rounded-2xl border border-[#D8E8D9] bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#4F8060]"><QrCode className="size-5" /></span><div><h2 className="font-comfortaa text-sm font-bold text-[#315B42]">At-pickup grooming handoff</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">Scan the owner’s pet QR, review the pet profile they share, and save this visit’s check and aftercare summary.</p></div></div>
          <button type="button" onClick={startHandoffPreview} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]"><QrCode className="size-4" /> Scan pet QR</button>
        </div>


        <div className="md:grid md:grid-cols-[220px_minmax(0,1fr)] md:gap-5">
          <aside className="mb-4 hidden rounded-xl border border-[#E1EAE1] bg-white p-3 md:block">
            <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#819184]">Salon workspace</p>
            <nav className="grid gap-1" aria-label="Salon workspace sections">{navItems.map(({ id, title: label, icon: Icon }) => <button type="button" key={id} onClick={() => setTab(id)} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold ${tab === id ? "bg-[#EAF4EA] text-[#3F7652]" : "text-[#607265] hover:bg-[#F7FBF7]"}`}><Icon className="size-4" />{label}</button>)}</nav>
            <button type="button" onClick={() => setTab("points")} className="mt-4 w-full border-t border-[#E8EFE8] pt-4 text-left"><span className="flex items-center gap-2 text-xs font-semibold text-[#758779]"><Gift className="size-4 text-[#6F9876]" /> Partner Boost Credits</span><span className="mt-2 block font-comfortaa text-lg font-bold text-[#315B42]">{sampleCreditBalance} <span className="text-[10px] font-normal">sample</span></span><span className="mt-1 block text-[10px] leading-4 text-[#87968A]">Example balance · up to {sampleCreditBalance} unique reaches.</span></button>
          </aside>

          <main className="min-w-0">
            {tab === "pets" && (
              <section className="rounded-xl border border-[#E1EAE1] bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Primary workspace</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Pet profiles & owners</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">A person can be connected to several independent pet records. Search with a pet, owner contact, or microchip number.</p></div><PreviewBadge /></div>
                <label className="relative block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7A9080]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pet name, owner email or phone, microchip" className="w-full rounded-lg border border-[#D8E8D9] bg-[#FBFDFB] py-3 pl-10 pr-3 text-sm outline-none focus:border-[#82A98A]" /></label>
                <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(260px,.9fr)_minmax(0,1.1fr)]">
                  <div className="space-y-2" aria-label="Pet records">
                    {filteredPets.map((pet) => <button type="button" key={pet.id} onClick={() => setSelectedPetId(pet.id)} className={`w-full rounded-xl border p-3 text-left transition-colors ${selectedPetId === pet.id ? "border-[#91B69A] bg-[#F7FBF7]" : "border-[#E5ECE5] bg-white hover:border-[#BDD4C0]"}`}><span className="flex items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><PawPrint className="size-5" /></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2 font-comfortaa text-sm font-bold text-[#315B42]">{pet.name}<span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold text-[#6B8170]">{pet.chip.slice(-6)}</span></span><span className="mt-1 block text-xs text-[#66796A]">{pet.owner} · {pet.breed}</span></span><ChevronRight className="size-4 text-[#85A08A]" /></span></button>)}
                    {filteredPets.length === 0 && <p className="rounded-xl border border-dashed border-[#D8E8D9] p-6 text-center text-sm text-[#718174]">No matching sample pet. Try a pet name, owner contact, or chip number.</p>}
                    <div className="rounded-xl bg-[#F7FBF7] px-3 py-2 text-[10px] leading-4 text-[#6D7E70]"><Users className="mr-1 inline size-3.5" /> Rita Chen has two separate pet profiles linked to one contact.</div>
                  </div>
                  {selectedPet && <article className="rounded-xl border border-[#E1EAE1] p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><PawPrint className="size-6" /></span><div><h3 className="font-comfortaa text-lg font-bold text-[#315B42]">{selectedPet.name}</h3><p className="text-xs text-[#66796A]">{selectedPet.breed} · {selectedPet.age}</p></div></div><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-semibold text-[#58715D]">Owner profile</span></div>
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{[["Sex", selectedPet.sex],["Weight", selectedPet.weight],["Microchip", selectedPet.chip]].map(([label, value]) => <div key={label} className="rounded-lg bg-[#F7FBF7] p-3"><p className="text-[10px] font-semibold text-[#829184]">{label}</p><p className="mt-1 break-words text-xs font-semibold text-[#45634D]">{value}</p></div>)}</div>
                    <div className="mt-4 rounded-xl border border-[#E2ECE2] p-3"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><CircleUserRound className="size-4" /> Owner contact</div><p className="mt-2 text-sm font-semibold text-[#315B42]">{selectedPet.owner}</p><p className="mt-1 text-xs text-[#66796A]">{selectedPet.email} · {selectedPet.phone}</p><p className="mt-2 text-[10px] leading-4 text-[#829184]">Owner and pet can be searched in either direction. The pet record stays independent if its owner changes.</p></div>
                    <div className="mt-4"><div className="flex items-center justify-between gap-2"><h4 className="font-comfortaa text-sm font-bold text-[#315B42]">Care history shared with this salon</h4><span className="text-[10px] text-[#829184]">Owner permission</span></div><div className="mt-2 space-y-2">{selectedPet.visits.map((visit) => <div key={`${visit.date}-${visit.provider}`} className="rounded-lg border border-[#E6EDE6] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><button type="button" onClick={() => setSelectedVisitRecord({ pet: selectedPet, visit })} className="text-left text-xs font-semibold text-[#45634D] hover:text-[#315B42]">{visit.date} · {visit.kind}</button><VisitSource source={visit.source} /></div><p className="mt-1 text-xs font-bold text-[#315B42]">{visit.provider}</p><p className="mt-1 text-[10px] leading-4 text-[#718174]">{visit.detail}</p></div>)}</div><button type="button" onClick={startHandoffPreview} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#3F7652]">Add salon visit summary <ArrowRight className="size-3.5" /></button></div>
                  </article>}
                </div>
                <p className="mt-4 border-t border-[#E8EFE8] pt-3 text-[10px] leading-4 text-[#819184]">External salon or mobile-groomer history appears only when the owner shares it. This salon’s visit records remain separately attributed to {workspaceName}.</p>
              </section>
            )}

            {tab === "visits" && (
              <section className="rounded-xl border border-[#E1EAE1] bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Service handoff</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Salon visit records</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">Grooming checks and aftercare summaries from services completed at your salon.</p></div><button type="button" onClick={startHandoffPreview} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white"><Plus className="size-4" /> Record handoff</button></div>
                <div className="space-y-2">{samplePets.flatMap((pet) => pet.visits.filter((visit) => visit.source === "This salon").map((visit) => ({ pet, visit }))).map(({ pet, visit }) => <article key={`${pet.id}-${visit.date}`} className="flex flex-col gap-3 rounded-xl border border-[#E5ECE5] p-4 sm:flex-row sm:items-center"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Scissors className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => setSelectedVisitRecord({ pet, visit })} className="font-comfortaa text-left text-sm font-bold text-[#315B42]">{pet.name} · {visit.kind}</button><VisitSource source={visit.source} /></div><p className="mt-1 text-xs text-[#66796A]">{pet.owner} · {visit.date} · {visit.detail}</p></div><button type="button" onClick={() => { setSelectedPetId(pet.id); setTab("pets"); }} className="text-left text-xs font-bold text-[#3F7652]">Open pet record</button></article>)}</div>
                <div className="mt-4 rounded-lg bg-[#F7FBF7] p-3 text-[10px] leading-4 text-[#718174]"><CalendarDays className="mr-1 inline size-3.5" /> This view records completed visits; it does not manage appointments or online booking.</div>
              </section>
            )}

            {tab === "offers" && (
              <section className="rounded-xl border border-[#E1EAE1] bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Second main workspace</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Promotions for local pet families</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">Create an offer, choose who it suits, then review how it appears to pet owners.</p></div><div className="flex flex-wrap gap-2"><Link to="/preview/local-offers" className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#BDD4C0] px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#F7FBF7]">View owner offers <ArrowRight className="size-4" /></Link><button type="button" onClick={() => { if (showOfferForm) resetOfferForm(); else { resetOfferForm(); setShowOfferForm(true); } }} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#BDD4C0] px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#F7FBF7]"><Plus className="size-4" /> New promotion</button></div></div>
                <div className="mb-4 rounded-lg border border-[#E3ECE3] bg-[#F7FBF7] px-3 py-2 text-[10px] leading-4 text-[#718174]">Preview only. Drafts and status changes stay in this browser session. Offers marked Live appear in the owner preview; nothing is published or sent to Mutopia.</div>
                {showOfferForm && <form onSubmit={submitOfferDraft} className="mb-4 rounded-xl border border-[#D8E8D9] bg-[#FBFDFB] p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-comfortaa text-base font-bold text-[#315B42]">{editingOfferId ? "Edit promotion" : "Create a promotion"}</h3><p className="mt-1 text-xs text-[#718174]">Share a clear offer and the pets, area, and dates it is meant for.</p></div><PreviewBadge /></div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="text-xs font-semibold text-[#45634D]">Promotion type *<select value={offerKind} onChange={(event) => setOfferKind(event.target.value as OfferKind)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal"><option>Service</option><option>Product</option><option>Event</option></select></label>
                    <label className="text-xs font-semibold text-[#45634D]">Promotion name *<input required value={title} onChange={(event) => { setTitle(event.target.value); setOfferFormError(""); }} maxLength={120} placeholder="e.g. First visit coat-care package" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-[#45634D]">Offer value *<input required value={discount} onChange={(event) => { setDiscount(event.target.value); setOfferFormError(""); }} maxLength={80} placeholder="e.g. 10% off or $5 off" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="flex items-start gap-2 rounded-lg border border-[#E3ECE3] bg-white p-3 text-xs font-semibold text-[#45634D] sm:col-span-2 lg:col-span-3"><input type="checkbox" checked={pointsRedemptionEnabled} onChange={(event) => setPointsRedemptionEnabled(event.target.checked)} className="mt-0.5 size-4 accent-[#3F7652]" /><span className="flex-1">Require Paw Points to redeem this offer<span className="mt-1 block font-normal leading-5 text-[#718174]">Leave unchecked for a coupon owners can save for free. Paw Points redemption is a planned feature and remains a preview.</span>{pointsRedemptionEnabled && <span className="mt-3 block max-w-xs">Points required *<input required type="number" min="1" step="1" value={pointsCost} onChange={(event) => { setPointsCost(event.target.value); setOfferFormError(""); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></span>}</span></label>
                    <label className="text-xs font-semibold text-[#45634D] sm:col-span-2">What is included? *<textarea required value={description} onChange={(event) => { setDescription(event.target.value); setOfferFormError(""); }} maxLength={800} rows={3} placeholder="Describe the service, product, or event and what the customer receives." className="mt-1.5 w-full resize-y rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-[#45634D]">Best fit<select value={audience} onChange={(event) => setAudience(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal"><option>All pets</option><option>Dogs · all sizes</option><option>Small dogs</option><option>Large dogs</option><option>Senior pets</option><option>Cats</option></select></label>
                    <label className="text-xs font-semibold text-[#45634D]">Area *<input required value={region} onChange={(event) => { setRegion(event.target.value); setOfferFormError(""); }} maxLength={120} placeholder="Vancouver" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-[#45634D]">Starts on *<input required type="date" value={startsOn} onChange={(event) => { setStartsOn(event.target.value); setOfferFormError(""); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-[#45634D]">Ends on *<input required type="date" value={endsOn} onChange={(event) => { setEndsOn(event.target.value); setOfferFormError(""); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                    <label className="text-xs font-semibold text-[#45634D] sm:col-span-2 lg:col-span-3">Terms or redemption notes <span className="font-normal text-[#829184]">(optional)</span><textarea value={terms} onChange={(event) => setTerms(event.target.value)} maxLength={500} rows={2} placeholder="Limitations, booking instructions, or how to redeem." className="mt-1.5 w-full resize-y rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label>
                  </div>
                  {offerFormError && <p role="alert" className="mt-3 text-xs font-semibold text-[#A34F3F]">{offerFormError}</p>}
                  <div className="mt-4 flex flex-wrap items-center gap-2"><button type="submit" className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Save preview draft</button><button type="button" onClick={() => saveOffer("Pending review")} disabled={!title.trim() || !discount.trim() || !description.trim() || !region.trim() || !startsOn || !endsOn} className="rounded-lg border border-[#A9C9AE] px-4 py-2.5 text-sm font-bold text-[#3F7652] disabled:opacity-50">Submit for review</button><button type="button" onClick={previewCurrentOffer} className="rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Preview as pet owner</button><button type="button" onClick={resetOfferForm} className="px-3 py-2 text-sm font-semibold text-[#718174]">Cancel</button></div>
                </form>}
                <nav className="mb-4 flex gap-2 overflow-x-auto pb-1" aria-label="Promotion status filter">{(["All", "Draft", "Pending review", "Live", "Paused", "Scheduled", "Expired"] as const).map((status) => <button key={status} type="button" onClick={() => setOfferStatusFilter(status)} aria-pressed={offerStatusFilter === status} className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${offerStatusFilter === status ? "border-[#91B69A] bg-[#EAF4EA] text-[#315B42]" : "border-[#E1EAE1] bg-white text-[#718174]"}`}>{status}</button>)}</nav>
                <div className="space-y-2">{offersWithStatus.filter((offer) => offerStatusFilter === "All" || offer.displayStatus === offerStatusFilter).map((offer) => <article key={offer.id} className="flex flex-col gap-3 rounded-xl border border-[#E5ECE5] p-4 sm:flex-row sm:items-center"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Megaphone className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{offer.title}</h3><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${offer.displayStatus === "Live" ? "bg-[#EAF4EA] text-[#416B4A]" : offer.displayStatus === "Pending review" ? "bg-[#FFF6E5] text-[#8A671D]" : "bg-[#F1F4F1] text-[#68776A]"}`}>{offer.displayStatus} · preview</span><span className="rounded-full bg-[#F7FBF7] px-2 py-0.5 text-[9px] font-semibold text-[#718174]">{offer.kind}</span>{offer.pointsCost ? <span className="rounded-full bg-[#FFF6E5] px-2 py-0.5 text-[9px] font-bold text-[#8A671D]">{offer.pointsCost} Paw Points</span> : <span className="rounded-full bg-[#F1F8F1] px-2 py-0.5 text-[9px] font-semibold text-[#58715D]">Free to save</span>}</div><p className="mt-1 text-xs font-semibold text-[#4E8060]">{offer.discount}</p><p className="mt-1 text-xs leading-5 text-[#66796A]">{offer.description}</p><p className="mt-1 text-[10px] text-[#718174]">{offer.region} · {offer.audience} · {offer.startsOn || "Start date not set"}{offer.endsOn ? ` to ${offer.endsOn}` : " · No end date"}</p></div><div className="flex flex-wrap gap-3"><button type="button" onClick={() => setOfferPreview(offer)} className="text-left text-xs font-bold text-[#3F7652]">Preview</button><button type="button" onClick={() => editOffer(offer)} className="text-left text-xs font-bold text-[#3F7652]">Edit</button>{offer.displayStatus === "Pending review" && <button type="button" onClick={() => setOffers((items) => items.map((item) => item.id === offer.id ? { ...item, status: "Live" } : item))} className="text-left text-xs font-bold text-[#3F7652]">Approve in preview</button>}{(offer.displayStatus === "Live" || offer.displayStatus === "Scheduled") && <button type="button" onClick={() => setOffers((items) => items.map((item) => item.id === offer.id ? { ...item, status: "Paused" } : item))} className="text-left text-xs font-bold text-[#3F7652]">Pause</button>}{offer.displayStatus === "Paused" && <button type="button" onClick={() => setOffers((items) => items.map((item) => item.id === offer.id ? { ...item, status: "Live" } : item))} className="text-left text-xs font-bold text-[#3F7652]">Resume</button>}</div></article>)}{offersWithStatus.filter((offer) => offerStatusFilter === "All" || offer.displayStatus === offerStatusFilter).length === 0 && <p className="rounded-xl border border-dashed border-[#D8E8D9] p-8 text-center text-sm text-[#718174]">No promotions in this status yet. Create one to see the review flow.</p>}</div>
                <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#F7FBF7] p-3 text-[10px] leading-4 text-[#718174]"><Gift className="size-4 shrink-0 text-[#6F9876]" /> Draft rule: 1 Boost Credit = 1 eligible pet-parent account that sees this offer. The same account counts once per offer in 30 days. This preview never deducts credits.</div>
              </section>
            )}

            {tab === "points" && (
              <section className="space-y-4">
                <div className="rounded-xl border border-[#D8E8D9] bg-white p-5 shadow-sm sm:p-6"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><Gift className="size-4" /> Partner Boost Credits · sample</p><div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="text-xs text-[#718174]">Available preview balance</p><p className="mt-1 font-comfortaa text-3xl font-bold text-[#315B42]">{sampleCreditBalance} credits</p><p className="mt-1 text-xs text-[#66796A]">Up to {sampleCreditBalance} qualified, unique pet-parent accounts reached</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setInvitePreviewOpen(true)} className="rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-bold text-[#3F7652]">Invite a pet parent</button><button type="button" onClick={() => { setBoostError(""); setPointsNoticeOpen(true); }} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Preview promotion boost</button></div></div><div className="mt-4 grid gap-2 sm:grid-cols-2"><p className="rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]"><strong>1 credit = 1 reach.</strong> One eligible logged-in pet-parent account must actually see the offer; the same account is counted once per offer in 30 days.</p><p className="rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]"><strong>Draft cash price:</strong> C$6 per 1,000 qualified reaches. Unserved reach stays in the balance; this sample never charges money.</p></div><p className="mt-3 text-[10px] leading-4 text-[#829184]">Temporary product rules. The balance and boost actions are session-only samples, not a live ledger or promotion.</p></div>
                <div className="rounded-xl border border-[#E1EAE1] bg-white p-5 shadow-sm sm:p-6"><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">How credits are planned to be earned</h2><div className="mt-4 space-y-2">{[{ label: "First verified service milestone", date: "Once per partner · first completed service report", amount: "+50" }, { label: "Completed service for an existing Mutopia client", date: "Per unique completed service report", amount: "+5" }, { label: "Bring a new pet parent to Mutopia", date: "After account verification and first linked service report", amount: "+20" }, { label: "Invite a new service partner", date: "After verification and their first eligible milestone", amount: "+100" }].map((entry) => <div key={entry.label} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#F7FBF7] px-3 py-3"><div><p className="text-xs font-semibold text-[#45634D]">{entry.label}</p><p className="mt-1 text-[10px] leading-4 text-[#829184]">{entry.date} · proposed</p></div><strong className="text-xs text-[#315B42]">{entry.amount} credits</strong></div>)}</div>{boostedPromotions.length > 0 && <div className="mt-4 border-t border-[#E8EFE8] pt-4"><h3 className="text-xs font-bold text-[#315B42]">Boost previews in this session</h3><div className="mt-2 space-y-2">{boostedPromotions.map((entry) => <p key={entry.id} className="flex justify-between gap-3 rounded-lg bg-[#F7FBF7] px-3 py-2 text-xs"><span className="text-[#66796A]">{entry.title}</span><strong className="shrink-0 text-[#315B42]">−{entry.credits} sample credits</strong></p>)}</div></div>}</div>
                {pointsNoticeOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#183322]/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPointsNoticeOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="points-preview-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Sample workflow</p><h2 id="points-preview-title" className="mt-1 font-comfortaa text-lg font-bold text-[#315B42]">Boost a local offer</h2></div><button type="button" onClick={() => setPointsNoticeOpen(false)} aria-label="Close promotion boost" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><label className="mt-4 block text-xs font-semibold text-[#45634D]">Live promotion<select value={selectedBoostOffer?.id ?? ""} onChange={(event) => { setBoostOfferId(event.target.value); setBoostError(""); }} disabled={boostableOffers.length === 0} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal disabled:bg-[#F4F7F4]">{boostableOffers.map((offer) => <option key={offer.id} value={offer.id}>{offer.title}</option>)}</select></label><label className="mt-3 block text-xs font-semibold text-[#45634D]">Credits to budget<input type="number" min="1" max={sampleCreditBalance} step="1" value={boostCredits} onChange={(event) => { setBoostCredits(event.target.value); setBoostError(""); }} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 text-sm font-normal" /></label><p className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]">Up to <strong>{Number.isInteger(Number(boostCredits)) && Number(boostCredits) > 0 ? Number(boostCredits) : 0} eligible unique accounts</strong> may see this offer. At the draft rate, this budget is about <strong>C${(Number(boostCredits) * 0.006 || 0).toFixed(2)}</strong>. Repeated views from the same person do not count twice within 30 days.</p><p className="mt-2 text-[10px] leading-4 text-[#829184]">A real campaign only spends for actual qualified reach. This preview simulates the budget locally and makes no live changes or charges.</p>{boostError && <p role="alert" className="mt-3 text-xs font-semibold text-[#A34F3F]">{boostError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setPointsNoticeOpen(false)} className="rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Cancel</button><button type="button" onClick={saveBoostPreview} disabled={!selectedBoostOffer || sampleCreditBalance < 1} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Preview this budget</button></div></section></div>}
                {invitePreviewOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#183322]/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInvitePreviewOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="partner-invite-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl"><div className="flex items-start justify-between gap-3"><h2 id="partner-invite-title" className="font-comfortaa text-lg font-bold text-[#315B42]">Invite a pet parent</h2><button type="button" onClick={() => setInvitePreviewOpen(false)} aria-label="Close invitation preview" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><p className="mt-3 text-sm leading-6 text-[#66796A]">“Join me on Mutopia to keep your pet’s care notes and service summaries together.”</p><p className="mt-3 rounded-lg border border-dashed border-[#D8E8D9] bg-[#FBFDFB] p-3 text-xs leading-5 text-[#718174]">Temporary rule: earn 20 Partner Boost Credits after a newly invited pet parent verifies their account and completes their first service report within 30 days. The invitation link and attribution are not connected in this preview.</p><button type="button" onClick={() => setInvitePreviewOpen(false)} className="mt-5 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Close preview</button></section></div>}
              </section>
            )}
          </main>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#DCE7DC] bg-white/95 px-1 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-2px_12px_rgba(30,60,40,.08)] md:hidden" aria-label="Mobile salon navigation">
        <button type="button" onClick={() => setTab("pets")} className={`py-1 text-[10px] font-semibold ${tab === "pets" ? "text-[#3F7652]" : "text-[#738275]"}`}><PawPrint className="mx-auto mb-0.5 size-5" />Pets</button>
        <button type="button" onClick={() => setTab("visits")} className={`py-1 text-[10px] font-semibold ${tab === "visits" ? "text-[#3F7652]" : "text-[#738275]"}`}><FileHeart className="mx-auto mb-0.5 size-5" />Visits</button>
        <button type="button" onClick={startHandoffPreview} className="py-1 text-[10px] font-semibold text-white"><span className="mx-auto mb-0.5 flex size-9 -translate-y-3 items-center justify-center rounded-full bg-[#3F7652] shadow-md"><QrCode className="size-4" /></span><span className="-mt-3 block">Scan QR</span></button>
        <button type="button" onClick={() => setTab("offers")} className={`py-1 text-[10px] font-semibold ${tab === "offers" ? "text-[#3F7652]" : "text-[#738275]"}`}><Megaphone className="mx-auto mb-0.5 size-5" />Promotions</button>
        <button type="button" onClick={() => setTab("points")} className={`py-1 text-[10px] font-semibold ${tab === "points" ? "text-[#3F7652]" : "text-[#738275]"}`}><Gift className="mx-auto mb-0.5 size-5" />Boost</button>
      </nav>
      {offerPreview && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOfferPreview(null); }}><section role="dialog" aria-modal="true" aria-labelledby="owner-offer-preview-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-[#F4F8F4] p-4 shadow-xl sm:rounded-2xl sm:p-5"><div className="mb-3 flex items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Pet owner view · preview</p><button type="button" onClick={() => setOfferPreview(null)} aria-label="Close promotion preview" className="rounded-full bg-white p-2 text-[#718174] hover:bg-[#EAF4EA]"><X className="size-5" /></button></div><article className="rounded-2xl border border-[#D8E8D9] bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><span className="rounded-full bg-[#EAF4EA] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">{offerPreview.kind} · {offerPreview.audience}</span><span className="rounded-lg bg-[#3F7652] px-3 py-1.5 text-xs font-bold text-white">{offerPreview.discount}</span></div>{offerPreview.pointsCost && <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#FFF6E5] px-2.5 py-1 text-[10px] font-bold text-[#8A671D]"><Gift className="size-3" />Redeem with {offerPreview.pointsCost} Paw Points</p>}<h2 id="owner-offer-preview-title" className="mt-4 font-comfortaa text-xl font-bold text-[#315B42]">{offerPreview.title}</h2><p className="mt-2 text-sm leading-6 text-[#66796A]">{offerPreview.description}</p><p className="mt-4 flex items-center gap-2 text-xs font-semibold text-[#58715D]"><MapPin className="size-4 text-[#4F8060]" />{offerPreview.region}</p><p className="mt-2 flex items-center gap-2 text-xs text-[#718174]"><CalendarDays className="size-4" />{offerPreview.startsOn || "Start date not set"}{offerPreview.endsOn ? ` – ${offerPreview.endsOn}` : " · No end date"}</p>{offerPreview.terms && <div className="mt-4 border-t border-[#E8F0E8] pt-3"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Terms</p><p className="mt-1 text-xs leading-5 text-[#66796A]">{offerPreview.terms}</p></div>}</article><p className="mt-3 rounded-lg border border-dashed border-[#CFE0D0] bg-white px-3 py-2 text-xs leading-5 text-[#718174]">This is a visual preview only. It is not published or visible in the real pet owner offers feed.</p><button type="button" onClick={() => setOfferPreview(null)} className="mt-3 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Back to promotions</button></section></div>}
      {selectedVisitRecord && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedVisitRecord(null); }}><section role="dialog" aria-modal="true" aria-labelledby="salon-visit-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">{selectedVisitRecord.visit.source === "This salon" ? "Salon record" : "Owner-shared record"}</p><h2 id="salon-visit-title" className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">{selectedVisitRecord.pet.name} · {selectedVisitRecord.visit.kind}</h2><p className="mt-1 text-xs text-[#718174]">{selectedVisitRecord.visit.date} · {selectedVisitRecord.visit.provider}</p></div><button type="button" onClick={() => setSelectedVisitRecord(null)} aria-label="Close visit details" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><p className="mt-4 text-sm leading-6 text-[#66796A]">{selectedVisitRecord.visit.detail}. This sample summary belongs to the pet record and keeps the source provider clearly labelled.</p><div className="mt-4 grid gap-2 sm:grid-cols-2"><div className="rounded-xl bg-[#F7FBF7] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Pet</p><p className="mt-1 text-sm font-semibold text-[#315B42]">{selectedVisitRecord.pet.name} · {selectedVisitRecord.pet.breed}</p></div><div className="rounded-xl bg-[#F7FBF7] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-[#718174]">Owner</p><p className="mt-1 text-sm font-semibold text-[#315B42]">{selectedVisitRecord.pet.owner}</p></div></div><p className="mt-4 rounded-lg border border-dashed border-[#D8E8D9] bg-[#FBFDFB] p-3 text-xs leading-5 text-[#718174]">Sample preview · report photos and saved AI summary are not connected in this workspace.</p><button type="button" onClick={() => { setSelectedPetId(selectedVisitRecord.pet.id); setSelectedVisitRecord(null); setTab("pets"); }} className="mt-4 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Open pet profile</button></section></div>}
    </div>
  );
}
