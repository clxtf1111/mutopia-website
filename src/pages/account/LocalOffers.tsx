import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BadgePercent, Check, CheckCircle2, Clock3, Gift, MapPin, PawPrint, Search, ShieldCheck, Sparkles, Store, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { readPreviewPartnerOffers } from "@/lib/previewPartnerOffers";
import type { PetOut } from "@/lib/api";

type OfferCategory = "all" | "services" | "products" | "events";
type OfferView = "discover" | "coupons" | "skipped";
type LocalOffer = { id: string; title: string; partner: string; category: Exclude<OfferCategory, "all">; discount: string; audience: "dogs" | "cats" | "all"; region: string; expiry: string; details: string };

const categories: { id: OfferCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "services", label: "Services" },
  { id: "products", label: "Products" },
  { id: "events", label: "Events" },
];

const sampleOffers: LocalOffer[] = [
  { id: "grooming", title: "10% off a first grooming visit", partner: "Cedar Paws Studio", category: "services", discount: "10% off", audience: "dogs", region: "Vancouver", expiry: "Dec 31, 2026", details: "Valid for one in-store grooming visit in Vancouver. Show this saved coupon before the service. One use per household." },
  { id: "treats", title: "$5 off selected treats", partner: "Local Pet Pantry", category: "products", discount: "$5 off", audience: "dogs", region: "Burnaby", expiry: "Jan 15, 2027", details: "Valid on selected dog treats while supplies last. One coupon per household." },
  { id: "cat-cafe", title: "Save $8 on a cat enrichment session", partner: "Whisker & Willow", category: "events", discount: "$8 off", audience: "cats", region: "North Vancouver", expiry: "Jan 22, 2027", details: "A small-group enrichment session for cats and their people. Reserve directly with the partner and show your saved offer." },
  { id: "walk", title: "Complimentary first group walk", partner: "Trail Tails Club", category: "services", discount: "First walk free", audience: "all", region: "Metro Vancouver", expiry: "Feb 1, 2027", details: "Meet local pet families on an instructor-led walk. The partner will confirm the route and suitability before the event." },
];

const initialSavedIds = ["treats"];
const previewPets: PetOut[] = [{ id: -1, name: "Mochi", pet_type: "Dog", breed: "Cavapoo" }];

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function readableDate(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

function getSessionOffers(): LocalOffer[] {
  const today = localDateString();
  return readPreviewPartnerOffers()
    .filter((offer) => offer.status === "Live" && offer.startsOn <= today && offer.endsOn >= today)
    .map((offer): LocalOffer => {
      const audience = offer.audience.toLowerCase();
      return {
        id: `partner-${offer.id}`,
        title: offer.title,
        partner: offer.businessName,
        category: offer.kind === "Product" ? "products" : offer.kind === "Event" ? "events" : "services",
        discount: offer.discount,
        audience: audience.includes("cat") ? "cats" : audience.includes("dog") ? "dogs" : "all",
        region: offer.region,
        expiry: readableDate(offer.endsOn),
        details: [offer.description, offer.terms].filter(Boolean).join(" "),
      };
    });
}

function matchesPet(offer: LocalOffer, petType?: string) {
  if (offer.audience === "all" || !petType) return true;
  const normalized = petType.toLowerCase();
  return offer.audience === "dogs" ? normalized.includes("dog") : normalized.includes("cat");
}

export default function LocalOffers({ previewMode = false }: { previewMode?: boolean }) {
  const { pets, fetchPets } = useAccountStore();
  const visiblePets = previewMode ? previewPets : pets;
  const [category, setCategory] = useState<OfferCategory>("all");
  const [view, setView] = useState<OfferView>("discover");
  const [expandedCoupon, setExpandedCoupon] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<LocalOffer | null>(null);
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(initialSavedIds);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const activePet = useMemo(() => visiblePets.find((pet) => pet.id === activePetId) ?? null, [visiblePets, activePetId]);

  useEffect(() => { if (!previewMode) void fetchPets(); }, [fetchPets, previewMode]);
  useEffect(() => {
    if (!activePetId && visiblePets.length > 0) setActivePetId(visiblePets[0].id);
    if (activePetId && !visiblePets.some((pet) => pet.id === activePetId)) setActivePetId(visiblePets[0]?.id ?? null);
  }, [visiblePets, activePetId]);

  const offers = useMemo(() => [...getSessionOffers(), ...sampleOffers], []);
  const visibleOffers = useMemo(() => offers.filter((offer) => {
    const matchesView = view === "coupons" ? savedIds.includes(offer.id) : view === "skipped" ? skippedIds.includes(offer.id) : !skippedIds.includes(offer.id);
    const matchesCategory = view !== "discover" || category === "all" || offer.category === category;
    const matchesSearch = !search.trim() || `${offer.title} ${offer.partner} ${offer.region} ${offer.details}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesView && matchesCategory && matchesSearch;
  }), [category, offers, search, savedIds, skippedIds, view]);

  const saveOffer = (offer: LocalOffer) => {
    setSavedIds((current) => current.includes(offer.id) ? current : [...current, offer.id]);
    setSkippedIds((current) => current.filter((id) => id !== offer.id));
    setNotice(`${offer.title} added to your sample coupon wallet.`);
    setSelectedOffer(null);
  };
  const skipOffer = (offer: LocalOffer) => {
    setSkippedIds((current) => current.includes(offer.id) ? current : [...current, offer.id]);
    setNotice(`${offer.title} moved to Skipped in this preview.`);
    setSelectedOffer(null);
  };
  const removeCoupon = (offer: LocalOffer) => {
    setSavedIds((current) => current.filter((id) => id !== offer.id));
    setNotice(`${offer.title} removed from your sample coupon wallet.`);
  };

  const viewLabels: { id: OfferView; label: string; icon: typeof MapPin }[] = [
    { id: "discover", label: "Discover offers", icon: MapPin },
    { id: "coupons", label: "My coupons", icon: Gift },
    { id: "skipped", label: "Skipped", icon: X },
  ];

  return (
    <div className="pet-care-theme min-h-full w-full">
      <AccountContentContainer className="px-5 pb-8 pt-6 sm:px-6 sm:pb-10">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#4E8060]"><MapPin className="size-4" aria-hidden="true" /> Local pet community</p>
            <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-[30px]">Local offers & coupons</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Discover nearby offers that suit your pet, then keep the coupons you want in your wallet.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2"><span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#D8E8D9] bg-white px-3 py-1.5 text-xs font-semibold text-[#58715D]"><Sparkles className="size-3.5" aria-hidden="true" /> {previewMode ? "Owner preview · session only" : "Sample preview · not connected"}</span>{previewMode && <Link to="/partner/preview" className="inline-flex items-center gap-1 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-xs font-bold text-[#3F7652]">Back to salon <ArrowRight className="size-3.5" /></Link>}</div>
        </div>

        {previewMode && <p className="mb-4 rounded-lg border border-dashed border-[#D8E8D9] bg-white px-3 py-2 text-xs leading-5 text-[#718174]">Live promotions created in the salon preview appear here for this browser session only. They are not published to Mutopia.</p>}

        {notice && <p role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-[#D8E8D9] bg-[#F1F8F1] px-4 py-3 text-sm text-[#416B4A]"><Check className="size-4 shrink-0" />{notice}</p>}

        <section className="mb-5 grid gap-3 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><PawPrint className="size-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-[#718174]">Personalized for</p><p className="mt-1 font-comfortaa text-sm font-bold text-[#315B42]">{activePet?.name ?? "Your household"}</p></div></div>
          {visiblePets.length > 1 && <label className="text-sm font-semibold text-[#58715D]">Change pet<select value={activePetId ?? ""} onChange={(event) => setActivePetId(Number(event.target.value))} className="ml-2 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 font-normal">{visiblePets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label>}
          <div className="flex items-center gap-2 text-xs text-[#66796A] sm:justify-end"><MapPin className="size-4 text-[#4F8060]" /> Metro Vancouver <span className="text-[#829184]">· sample area</span></div>
        </section>

        <nav className="mb-5 flex gap-2 overflow-x-auto border-b border-[#E3ECE3] pb-2" aria-label="Offers and coupon wallet">
          {viewLabels.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { setView(id); setNotice(""); }} aria-pressed={view === id} className={`shrink-0 rounded-lg px-3 py-2.5 text-xs font-semibold sm:px-4 sm:text-sm ${view === id ? "bg-[#EAF4EA] text-[#3F7652]" : "text-[#66796A] hover:bg-[#F7FBF7]"}`}><Icon className="mr-2 inline size-4" />{label}{id === "coupons" ? ` (${savedIds.length})` : id === "skipped" ? ` (${skippedIds.length})` : ""}</button>)}
        </nav>

        {view === "discover" && <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <nav className="flex gap-2 overflow-x-auto" aria-label="Filter local offers">{categories.map((item) => <button key={item.id} type="button" onClick={() => setCategory(item.id)} aria-pressed={category === item.id} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${category === item.id ? "border-[#91B69A] bg-[#EAF4EA] text-[#315B42]" : "border-[#D8E8D9] bg-white text-[#66796A] hover:border-[#91B69A]"}`}>{item.label}</button>)}</nav>
            <label className="relative block sm:w-64"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#7A9080]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search offers" className="w-full rounded-lg border border-[#D8E8D9] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#82A98A]" /></label>
          </div>
          <div className="mb-4 flex items-start gap-2 rounded-xl bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#4F8060]" />Offers use basic details such as pet type and area. Private health records and medical notes are not used for marketing recommendations.</div>
        </>}

        {view === "coupons" && <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Your coupon wallet</h2><p className="mt-1 text-sm text-[#66796A]">Only offers you save appear here.</p></div><span className="inline-flex items-center gap-2 rounded-full bg-[#F1F8F1] px-3 py-1.5 text-xs font-semibold text-[#416B4A]"><Gift className="size-3.5" /> {savedIds.length} saved</span></div>}
        {view === "skipped" && <div className="mb-4"><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Skipped offers</h2><p className="mt-1 text-sm text-[#66796A]">Bring one back if you want to consider it later.</p></div>}

        {visibleOffers.length > 0 ? <div className="grid gap-3 md:grid-cols-2">{visibleOffers.map((offer) => {
          const saved = savedIds.includes(offer.id);
          const petMatch = matchesPet(offer, activePet?.pet_type);
          return <article key={offer.id} className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><BadgePercent className="size-5" /></span><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">{offer.discount}</span></div>
            <h3 className="mt-3 font-comfortaa text-sm font-bold text-[#315B42]">{offer.title}</h3><p className="mt-1 text-xs text-[#66796A]">{offer.partner} · {offer.region}</p>
            <p className="mt-3 flex items-center gap-1 text-[11px] text-[#718174]"><Clock3 className="size-3.5" /> Expires {offer.expiry} · {offer.audience === "all" ? "All pets" : offer.audience}</p>
            {view === "discover" && <p className={`mt-2 text-[10px] font-semibold ${petMatch ? "text-[#4F8060]" : "text-[#8A6B48]"}`}>{activePet ? petMatch ? `Good fit for ${activePet.name}` : `Not matched to ${activePet.name} · browse anyway` : "Add a pet profile for personalized matching"}</p>}
            {view === "skipped" ? <button type="button" onClick={() => { setSkippedIds((current) => current.filter((id) => id !== offer.id)); setNotice(`${offer.title} returned to Discover.`); }} className="mt-4 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">Return to offers</button> : view === "coupons" ? <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setExpandedCoupon(expandedCoupon === offer.id ? null : offer.id)} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">{expandedCoupon === offer.id ? "Hide details" : "How to use"}</button><button type="button" onClick={() => removeCoupon(offer)} className="rounded-lg px-3 py-2 text-xs font-semibold text-[#718174]">Remove coupon</button></div> : <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setSelectedOffer(offer)} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">View details</button><button type="button" disabled={saved} onClick={() => saveOffer(offer)} className="rounded-lg bg-[#3F7652] px-3 py-2 text-xs font-bold text-white disabled:bg-[#EAF4EA] disabled:text-[#416B4A]">{saved ? "Saved to wallet" : "Save coupon"}</button><button type="button" onClick={() => skipOffer(offer)} className="rounded-lg px-3 py-2 text-xs font-semibold text-[#718174]">Skip</button></div>}
            {expandedCoupon === offer.id && <div className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#607265]"><CheckCircle2 className="mr-1 inline size-3.5 text-[#4F8060]" />{offer.details}</div>}
          </article>;
        })}</div> : <section className="rounded-2xl border border-dashed border-[#CFE0D0] bg-white px-5 py-12 text-center shadow-sm"><span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Search className="size-6" /></span><h2 className="mt-4 font-comfortaa text-lg font-bold text-[#315B42]">{view === "coupons" ? "Your wallet is ready for a coupon" : view === "skipped" ? "No skipped offers" : "No matching local offers"}</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#66796A]">{view === "coupons" ? "Save an offer from Discover and it will appear here in this preview." : view === "skipped" ? "Offers you skip will be listed here, where you can bring them back." : "Try another category or search term. Nearby partner offers will appear here when available."}</p>{view !== "discover" && <button type="button" onClick={() => setView("discover")} className="mt-4 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Discover offers</button>}{!activePet && <Link to="/account/pets/new" className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-bold text-[#3F7652]">Add a pet profile <ArrowRight className="size-4" /></Link>}</section>}

        <div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/account/companion" className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Open Pet Companion <ArrowRight className="size-4" aria-hidden="true" /></Link><Link to="/grooming" className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#F7FBF7]"><Store className="size-4" aria-hidden="true" /> Browse grooming</Link></div>
      </AccountContentContainer>

      {selectedOffer && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOffer(null); }}><section role="dialog" aria-modal="true" aria-labelledby="offer-detail-title" className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">{selectedOffer.partner} · {selectedOffer.region}</p><h2 id="offer-detail-title" className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">{selectedOffer.title}</h2></div><button type="button" onClick={() => setSelectedOffer(null)} aria-label="Close offer details" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><p className="mt-4 text-sm leading-6 text-[#66796A]">{selectedOffer.details}</p><p className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]">Sample offer only. Saving it here does not contact the partner or reserve a service.</p><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => skipOffer(selectedOffer)} className="rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Skip</button><button type="button" onClick={() => saveOffer(selectedOffer)} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Save coupon</button></div></section></div>}
      <span className="sr-only">Selected category: {category}</span>
    </div>
  );
}
