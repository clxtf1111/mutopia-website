import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, BadgePercent, Check, CheckCircle2, Clock3, Gift, MapPin, PawPrint, Search, ShieldCheck, Sparkles, Store, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";
import { readPreviewPartnerOffers } from "@/lib/previewPartnerOffers";
import { buildImageUrl, claimLocalOffer, getLocalOffers, getMyOfferClaims, getMyPoints, getOwnerOfferPreferences, recordLocalOfferReach, updateOwnerOfferPreferences, type LocalOfferOut, type OwnerOfferPreferencesOut, type PartnerOfferClaimOut, type PetOut } from "@/lib/api";

type OfferCategory = "all" | "services" | "products" | "events";
type OfferView = "discover" | "coupons" | "skipped";
type LocalOffer = { id: string; backendId?: number; claimCode?: string; claimStatus?: PartnerOfferClaimOut["status"]; expiresAt?: string; imageUrl?: string; claimLimit?: number | null; remainingClaims?: number | null; title: string; partner: string; category: Exclude<OfferCategory, "all">; discount: string; pointsCost?: number | null; audience: "dogs" | "cats" | "all"; region: string; expiry: string; details: string };

const categories: { id: OfferCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "services", label: "Services" },
  { id: "products", label: "Products" },
  { id: "events", label: "Events" },
];

const preferenceCategories = [
  { id: "grooming", label: "Grooming" },
  { id: "medical", label: "Veterinary care" },
  { id: "daycare_training", label: "Daycare & training" },
  { id: "food", label: "Food" },
  { id: "supplies", label: "Supplies" },
  { id: "activity", label: "Activities" },
  { id: "service", label: "Other services" },
  { id: "other", label: "Other" },
];

const sampleOffers: LocalOffer[] = [
  { id: "grooming", title: "10% off a first grooming visit", partner: "Cedar Paws Studio", category: "services", discount: "10% off", audience: "dogs", region: "Vancouver", expiry: "Dec 31, 2026", details: "Valid for one in-store grooming visit in Vancouver. Show this saved coupon before the service. One use per household." },
  { id: "treats", title: "$5 off selected treats", partner: "Local Pet Pantry", category: "products", discount: "$5 off", audience: "dogs", region: "Burnaby", expiry: "Jan 15, 2027", details: "Valid on selected dog treats while supplies last. One coupon per household." },
  { id: "cat-cafe", title: "$5 off a cat enrichment session", partner: "Whisker & Willow", category: "events", discount: "$5 off · 100 points", pointsCost: 100, audience: "cats", region: "North Vancouver", expiry: "Jan 22, 2027", details: "A small-group enrichment session for cats and their people. Redeem 100 Paw Points for $5 off, then reserve directly with the partner and show your coupon." },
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
        pointsCost: offer.pointsCost ?? null,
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

function ReachTrackedOffer({ offerId, petId, enabled, imageUrl, children }: { offerId?: number; petId?: number; enabled: boolean; imageUrl?: string; children: ReactNode }) {
  const elementRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!enabled || !offerId || !elementRef.current || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        if (!timer && !sent) timer = setTimeout(() => {
          sent = true;
          void recordLocalOfferReach(offerId, petId).catch(() => undefined);
        }, 1000);
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: [0.5] });
    observer.observe(elementRef.current);
    return () => { if (timer) clearTimeout(timer); observer.disconnect(); };
  }, [enabled, offerId, petId]);
  return <article ref={elementRef} className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5">{imageUrl && <img src={imageUrl} alt="" className="mb-3 aspect-[16/7] w-full rounded-xl object-cover" />}{children}</article>;
}

function mapServerOffer(offer: LocalOfferOut): LocalOffer {
  const category = ["food", "supplies"].includes(offer.category) ? "products" : ["activity"].includes(offer.category) ? "events" : "services";
  const audience = offer.pet_types.includes("dog") ? "dogs" : offer.pet_types.includes("cat") ? "cats" : "all";
  const expiry = offer.ends_at ? readableDate(offer.ends_at.slice(0, 10)) : "No expiry set";
  const audienceDetails = [
    offer.pet_breeds.length ? `For: ${offer.pet_breeds.join(", ")}.` : "",
    offer.pet_sizes.length ? `Size: ${offer.pet_sizes.join(", ")}.` : "",
    offer.pet_life_stages.length ? `Age: ${offer.pet_life_stages.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
  const details = [offer.description, audienceDetails, offer.minimum_spend ? `Minimum spend: $${offer.minimum_spend} CAD.` : "", offer.promoted ? "Promoted offer." : ""].filter(Boolean).join(" ");
  return { id: `server-${offer.id}`, backendId: offer.id, imageUrl: offer.image_url ? buildImageUrl(offer.image_url) : undefined, claimLimit: offer.claim_limit, remainingClaims: offer.remaining_claims, title: offer.title, partner: offer.partner_name, category, discount: offer.discount_label, pointsCost: offer.points_cost || null, audience, region: offer.region || "Metro Vancouver", expiry, details };
}

function mapServerClaim(claim: PartnerOfferClaimOut): LocalOffer {
  const local = mapServerOffer({
    id: claim.offer_id,
    partner_id: 0,
    partner_name: claim.partner_name,
    title: claim.offer_title,
    description: "",
    category: "service",
    discount_label: claim.discount_label,
    minimum_spend: claim.minimum_spend,
    points_cost: claim.points_charged,
    region: "",
    pet_types: [],
    pet_breeds: [],
    pet_sizes: [],
    pet_life_stages: [],
    starts_at: null,
    ends_at: null,
    status: "live",
    promoted: false,
    created_at: claim.claimed_at,
  });
  return { ...local, id: `claim-${claim.id}`, claimCode: claim.claim_code, claimStatus: claim.status, expiresAt: claim.expires_at, expiry: readableDate(claim.expires_at.slice(0, 10)) };
}

export default function LocalOffers({ previewMode = false }: { previewMode?: boolean }) {
  const [searchParams] = useSearchParams();
  const {
    pets,
    activePetId: storeActivePetId,
    setActivePetId: setStoreActivePetId,
    fetchPets,
  } = useAccountStore();
  const visiblePets = previewMode ? previewPets : pets;
  const [category, setCategory] = useState<OfferCategory>("all");
  const [view, setView] = useState<OfferView>("discover");
  const [expandedCoupon, setExpandedCoupon] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<LocalOffer | null>(null);
  const [previewActivePetId, setPreviewActivePetId] = useState<number | null>(
    () => Number(searchParams.get("pet_id")) || (previewMode ? previewPets[0].id : null),
  );
  const activePetId = previewMode ? previewActivePetId : storeActivePetId;
  const setActivePetId = previewMode ? setPreviewActivePetId : setStoreActivePetId;
  const [savedIds, setSavedIds] = useState<string[]>(previewMode ? initialSavedIds : []);
  const [redeemedIds, setRedeemedIds] = useState<string[]>([]);
  const [samplePointsBalance, setSamplePointsBalance] = useState(previewMode ? 120 : 0);
  const [serverOffers, setServerOffers] = useState<LocalOffer[]>([]);
  const [serverClaims, setServerClaims] = useState<LocalOffer[]>([]);
  const [loadingServerData, setLoadingServerData] = useState(false);
  const [serverError, setServerError] = useState("");
  const [preferredCategories, setPreferredCategories] = useState<string[]>([]);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmingRedemption, setConfirmingRedemption] = useState(false);
  const activePet = useMemo(() => visiblePets.find((pet) => pet.id === activePetId) ?? null, [visiblePets, activePetId]);

  useEffect(() => { if (!previewMode) void fetchPets(); }, [fetchPets, previewMode]);
  useEffect(() => {
    if (previewMode) return;
    let active = true;
    void getOwnerOfferPreferences()
      .then((result) => { if (active) setPreferredCategories(result.preferred_categories); })
      .catch(() => undefined)
      .finally(() => { if (active) setPreferencesLoaded(true); });
    return () => { active = false; };
  }, [previewMode]);
  useEffect(() => {
    const requestedPetId = Number(searchParams.get("pet_id")) || null;
    if (requestedPetId && visiblePets.some((pet) => pet.id === requestedPetId)) setActivePetId(requestedPetId);
  }, [searchParams, visiblePets, setActivePetId]);
  useEffect(() => {
    if (!activePetId && visiblePets.length > 0) {
      const requestedPetId = Number(searchParams.get("pet_id")) || null;
      setActivePetId(requestedPetId && visiblePets.some((pet) => pet.id === requestedPetId) ? requestedPetId : visiblePets[0].id);
    }
    if (activePetId && !visiblePets.some((pet) => pet.id === activePetId)) setActivePetId(visiblePets[0]?.id ?? null);
  }, [visiblePets, activePetId, searchParams, setActivePetId]);

  useEffect(() => {
    if (previewMode) return;
    let active = true;
    setLoadingServerData(true);
    setServerError("");
    const petType = activePet?.pet_type?.toLowerCase();
    void Promise.all([getLocalOffers(petType, activePet?.id ?? undefined), getMyOfferClaims(), getMyPoints()])
      .then(([offerResult, claimResult, pointsResult]) => {
        if (!active) return;
        setServerOffers(offerResult.items.map(mapServerOffer));
        const claims = claimResult.items.map(mapServerClaim);
        setServerClaims(claims);
        setSavedIds(claimResult.items.filter((claim) => claim.status !== "expired").map((claim) => `server-${claim.offer_id}`));
        setRedeemedIds(claimResult.items.filter((claim) => claim.status === "redeemed" || (claim.status === "active" && claim.points_charged > 0)).map((claim) => `server-${claim.offer_id}`));
        setSamplePointsBalance(pointsResult.balance);
      })
      .catch((error: unknown) => { if (active) setServerError(error instanceof Error ? error.message : "Could not load local offers."); })
      .finally(() => { if (active) setLoadingServerData(false); });
    return () => { active = false; };
  }, [activePet?.id, activePet?.pet_type, previewMode]);

  const offers = useMemo(() => previewMode ? [...getSessionOffers(), ...sampleOffers] : serverOffers, [previewMode, serverOffers]);
  const visibleOffers = useMemo(() => (view === "coupons" && !previewMode ? serverClaims : offers).filter((offer) => {
    const matchesView = view === "coupons" ? previewMode ? savedIds.includes(offer.id) : true : view === "skipped" ? skippedIds.includes(offer.id) : !skippedIds.includes(offer.id);
    const matchesCategory = view !== "discover" || category === "all" || offer.category === category;
    const matchesSearch = !search.trim() || `${offer.title} ${offer.partner} ${offer.region} ${offer.details}`.toLowerCase().includes(search.trim().toLowerCase());
    return matchesView && matchesCategory && matchesSearch;
  }), [category, offers, previewMode, savedIds, serverClaims, search, skippedIds, view]);

  const saveOffer = async (offer: LocalOffer) => {
    if (!previewMode && offer.backendId) {
      try {
        const claim = await claimLocalOffer(offer.backendId, activePetId ?? undefined);
        setServerClaims((current) => current.some((item) => item.claimCode === claim.claim_code) ? current : [...current, mapServerClaim(claim)]);
        setSavedIds((current) => current.includes(`server-${claim.offer_id}`) ? current : [...current, `server-${claim.offer_id}`]);
        setSkippedIds((current) => current.filter((id) => id !== offer.id));
        setNotice(`${offer.title} saved to your coupon wallet.`);
        setSelectedOffer(null);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Could not save this offer.");
      }
      return;
    }
    setSavedIds((current) => current.includes(offer.id) ? current : [...current, offer.id]);
    setSkippedIds((current) => current.filter((id) => id !== offer.id));
    setNotice(`${offer.title} added to your sample coupon wallet.`);
    setSelectedOffer(null);
  };
  const togglePreference = async (selectedCategory: string) => {
    const next = preferredCategories.includes(selectedCategory)
      ? preferredCategories.filter((item) => item !== selectedCategory)
      : [...preferredCategories, selectedCategory];
    const previous = preferredCategories;
    setPreferredCategories(next);
    setSavingPreferences(true);
    setServerError("");
    try {
      const result: OwnerOfferPreferencesOut = await updateOwnerOfferPreferences(next);
      setPreferredCategories(result.preferred_categories);
      const reorderedOffers = await getLocalOffers(activePet?.pet_type?.toLowerCase(), activePet?.id ?? undefined);
      setServerOffers(reorderedOffers.items.map(mapServerOffer));
      setNotice("Your offer interests were saved. They only change offer ordering.");
    } catch (error) {
      setPreferredCategories(previous);
      setServerError(error instanceof Error ? error.message : "Could not save your offer interests.");
    } finally {
      setSavingPreferences(false);
    }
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
  const openOfferDetails = (offer: LocalOffer) => {
    setConfirmingRedemption(false);
    setSelectedOffer(offer);
  };
  const redeemOffer = async (offer: LocalOffer) => {
    const cost = offer.pointsCost ?? 0;
    if (cost <= 0 || redeemedIds.includes(offer.id)) return;
    if (!previewMode && offer.backendId) {
      try {
        const claim = await claimLocalOffer(offer.backendId, activePetId ?? undefined);
        setServerClaims((current) => current.some((item) => item.claimCode === claim.claim_code) ? current : [...current, mapServerClaim(claim)]);
        setSavedIds((current) => current.includes(`server-${claim.offer_id}`) ? current : [...current, `server-${claim.offer_id}`]);
        setRedeemedIds((current) => current.includes(offer.id) ? current : [...current, offer.id]);
        const points = await getMyPoints();
        setSamplePointsBalance(points.balance);
        setNotice(`${offer.title} redeemed and added to your coupon wallet. Your code is ${claim.claim_code}.`);
        setSelectedOffer(null);
        setConfirmingRedemption(false);
      } catch (error) {
        setNotice(error instanceof Error ? error.message : "Could not redeem this offer.");
      }
      return;
    }
    if (samplePointsBalance < cost) {
      setNotice(`You need ${cost - samplePointsBalance} more Paw Points to redeem this sample offer.`);
      setSelectedOffer(null);
      setConfirmingRedemption(false);
      return;
    }
    setSamplePointsBalance((balance) => balance - cost);
    setRedeemedIds((current) => current.includes(offer.id) ? current : [...current, offer.id]);
    setSavedIds((current) => current.includes(offer.id) ? current : [...current, offer.id]);
    setNotice(`${offer.title} redeemed for ${cost} sample Paw Points and added to your coupon wallet.`);
    setSelectedOffer(null);
    setConfirmingRedemption(false);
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
          <div className="flex flex-wrap items-center gap-2"><span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#D8E8D9] bg-white px-3 py-1.5 text-xs font-semibold text-[#58715D]"><Sparkles className="size-3.5" aria-hidden="true" /> {previewMode ? "Owner preview · session only" : "Connected offers"}</span>{previewMode && <Link to="/partner/preview" className="inline-flex items-center gap-1 rounded-lg border border-[#CFE0D0] bg-white px-3 py-2 text-xs font-bold text-[#3F7652]">Back to salon <ArrowRight className="size-3.5" /></Link>}</div>
        </div>

        {previewMode && <p className="mb-4 rounded-lg border border-dashed border-[#D8E8D9] bg-white px-3 py-2 text-xs leading-5 text-[#718174]">Live promotions created in the salon preview appear here for this browser session only. They are not published to Mutopia.</p>}

        {notice && <p role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-[#D8E8D9] bg-[#F1F8F1] px-4 py-3 text-sm text-[#416B4A]"><Check className="size-4 shrink-0" />{notice}</p>}
        {serverError && !previewMode && <p role="alert" className="mb-4 rounded-lg bg-[#FFF5F1] px-4 py-3 text-sm text-[#9B4E35]">{serverError}</p>}

        <section className="mb-5 grid gap-3 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><PawPrint className="size-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-[#718174]">Personalized for</p><p className="mt-1 font-comfortaa text-sm font-bold text-[#315B42]">{activePet?.name ?? "Your household"}</p></div></div>
          {visiblePets.length > 1 && <label className="text-sm font-semibold text-[#58715D]">Change pet<select value={activePetId ?? ""} onChange={(event) => setActivePetId(Number(event.target.value))} className="ml-2 rounded-lg border border-[#D8E8D9] bg-white px-3 py-2 font-normal">{visiblePets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label>}
          <div className="flex items-center gap-2 text-xs text-[#66796A] sm:justify-end"><MapPin className="size-4 text-[#4F8060]" />{previewMode ? <>Metro Vancouver <span className="text-[#829184]">· sample area</span></> : "Matched to your saved pet and account area"}</div>
        </section>

        <section className="mb-5 flex flex-col gap-3 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-white text-[#4F8060]"><Gift className="size-4" /></span><div><p className="text-xs font-bold text-[#315B42]">Paw Points{previewMode ? " · sample preview" : ""}</p><p className="mt-1 text-[10px] leading-4 text-[#718174]">{previewMode ? "Sample balance for trying point-redemption offers." : "Your connected rewards balance for selected partner offers."}</p></div></div>
          <p className="font-comfortaa text-lg font-bold text-[#315B42]">{loadingServerData && !previewMode ? "Loading…" : samplePointsBalance} <span className="text-xs font-semibold">points</span></p>
        </section>

        <nav className="mb-5 flex gap-2 overflow-x-auto border-b border-[#E3ECE3] pb-2" aria-label="Offers and coupon wallet">
          {viewLabels.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => { setView(id); setNotice(""); }} aria-pressed={view === id} className={`shrink-0 rounded-lg px-3 py-2.5 text-xs font-semibold sm:px-4 sm:text-sm ${view === id ? "bg-[#EAF4EA] text-[#3F7652]" : "text-[#66796A] hover:bg-[#F7FBF7]"}`}><Icon className="mr-2 inline size-4" />{label}{id === "coupons" ? ` (${savedIds.length})` : id === "skipped" ? ` (${skippedIds.length})` : ""}</button>)}
        </nav>

        {view === "discover" && <>
          {!previewMode && <section className="mb-4 rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5" aria-labelledby="offer-preferences-title">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 id="offer-preferences-title" className="font-comfortaa text-sm font-bold text-[#315B42]">What would you like to see first?</h2><p className="mt-1 text-xs leading-5 text-[#718174]">Choose interests to move those offer types higher. You can change this any time; health records are never used.</p></div><span className="text-[10px] text-[#718174]">{savingPreferences ? "Saving…" : preferencesLoaded ? "Saved to your account" : "Loading preferences…"}</span></div>
            <div className="mt-3 flex flex-wrap gap-2">{preferenceCategories.map((item) => {
              const selected = preferredCategories.includes(item.id);
              return <button key={item.id} type="button" disabled={savingPreferences || !preferencesLoaded} aria-pressed={selected} onClick={() => void togglePreference(item.id)} className={`rounded-full border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${selected ? "border-[#80A98A] bg-[#EAF4EA] text-[#315B42]" : "border-[#D8E8D9] bg-white text-[#66796A] hover:border-[#91B69A]"}`}>{selected ? "✓ " : "+ "}{item.label}</button>;
            })}</div>
          </section>}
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
          return <ReachTrackedOffer key={offer.id} offerId={offer.backendId} petId={activePetId ?? undefined} enabled={!previewMode && view === "discover"} imageUrl={offer.imageUrl}>
            <div className="flex items-start justify-between gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><BadgePercent className="size-5" /></span><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">{offer.discount}</span></div>
            <h3 className="mt-3 font-comfortaa text-sm font-bold text-[#315B42]">{offer.title}</h3><p className="mt-1 text-xs text-[#66796A]">{offer.partner} · {offer.region}</p>
            <p className="mt-3 flex items-center gap-1 text-[11px] text-[#718174]"><Clock3 className="size-3.5" /> Expires {offer.expiry} · {offer.audience === "all" ? "All pets" : offer.audience}</p>
            {offer.claimLimit != null && <p className="mt-2 text-[11px] font-semibold text-[#8A671D]">Limited offer · {offer.remainingClaims ?? 0} of {offer.claimLimit} left</p>}
            {offer.pointsCost ? <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FFF6E5] px-2.5 py-1 text-[10px] font-bold text-[#8A671D]"><Gift className="size-3" /> Redeem for {offer.pointsCost} Paw Points</p> : null}
            {view === "discover" && <p className={`mt-2 text-[10px] font-semibold ${petMatch ? "text-[#4F8060]" : "text-[#8A6B48]"}`}>{activePet ? petMatch ? `Good fit for ${activePet.name}` : `Not matched to ${activePet.name} · browse anyway` : "Add a pet profile for personalized matching"}</p>}
            {view === "skipped" ? <button type="button" onClick={() => { setSkippedIds((current) => current.filter((id) => id !== offer.id)); setNotice(`${offer.title} returned to Discover.`); }} className="mt-4 rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">Return to offers</button> : view === "coupons" ? <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setExpandedCoupon(expandedCoupon === offer.id ? null : offer.id)} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">{expandedCoupon === offer.id ? "Hide details" : "How to use"}</button>{previewMode && !redeemedIds.includes(offer.id) && <button type="button" onClick={() => removeCoupon(offer)} className="rounded-lg px-3 py-2 text-xs font-semibold text-[#718174]">Remove coupon</button>}{redeemedIds.includes(offer.id) && <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F8F1] px-3 py-2 text-xs font-semibold text-[#416B4A]"><Check className="size-3.5" /> Points used</span>}</div> : <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => openOfferDetails(offer)} className="rounded-lg border border-[#CFE0D0] px-3 py-2 text-xs font-bold text-[#3F7652]">View details</button>{offer.pointsCost ? <button type="button" disabled={saved} onClick={() => openOfferDetails(offer)} className="rounded-lg bg-[#3F7652] px-3 py-2 text-xs font-bold text-white disabled:bg-[#EAF4EA] disabled:text-[#416B4A]">{saved ? "In your wallet" : `Redeem · ${offer.pointsCost} pts`}</button> : <button type="button" disabled={saved} onClick={() => void saveOffer(offer)} className="rounded-lg bg-[#3F7652] px-3 py-2 text-xs font-bold text-white disabled:bg-[#EAF4EA] disabled:text-[#416B4A]">{saved ? "Saved to wallet" : "Save coupon"}</button>}<button type="button" onClick={() => skipOffer(offer)} className="rounded-lg px-3 py-2 text-xs font-semibold text-[#718174]">Skip</button></div>}
            {expandedCoupon === offer.id && <div className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#607265]"><CheckCircle2 className="mr-1 inline size-3.5 text-[#4F8060]" />{offer.details}{offer.claimCode && <p className="mt-2 font-bold text-[#315B42]">Your coupon code: {offer.claimCode}{offer.expiresAt ? ` · expires ${readableDate(offer.expiresAt.slice(0, 10))}` : ""}</p>}{offer.claimStatus && <p className="mt-1 font-semibold capitalize text-[#58715D]">Status: {offer.claimStatus}</p>}</div>}
          </ReachTrackedOffer>;
        })}</div> : <section className="rounded-2xl border border-dashed border-[#CFE0D0] bg-white px-5 py-12 text-center shadow-sm"><span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Search className="size-6" /></span><h2 className="mt-4 font-comfortaa text-lg font-bold text-[#315B42]">{view === "coupons" ? "Your wallet is ready for a coupon" : view === "skipped" ? "No skipped offers" : "No matching local offers"}</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#66796A]">{view === "coupons" ? "Save an offer from Discover and it will appear here in this preview." : view === "skipped" ? "Offers you skip will be listed here, where you can bring them back." : "Try another category or search term. Nearby partner offers will appear here when available."}</p>{view !== "discover" && <button type="button" onClick={() => setView("discover")} className="mt-4 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Discover offers</button>}{!activePet && <Link to="/account/pets/new" className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-bold text-[#3F7652]">Add a pet profile <ArrowRight className="size-4" /></Link>}</section>}

        <div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/account/companion" className="inline-flex items-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]">Open Pet Companion <ArrowRight className="size-4" aria-hidden="true" /></Link><Link to="/grooming" className="inline-flex items-center gap-2 rounded-lg border border-[#CFE0D0] bg-white px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#F7FBF7]"><Store className="size-4" aria-hidden="true" /> Browse grooming</Link></div>
      </AccountContentContainer>

      {selectedOffer && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelectedOffer(null); setConfirmingRedemption(false); } }}><section role="dialog" aria-modal="true" aria-labelledby="offer-detail-title" className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">{selectedOffer.partner} · {selectedOffer.region}</p><h2 id="offer-detail-title" className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">{selectedOffer.title}</h2></div><button type="button" onClick={() => { setSelectedOffer(null); setConfirmingRedemption(false); }} aria-label="Close offer details" className="rounded-full p-2 text-[#718174] hover:bg-[#F1F8F1]"><X className="size-5" /></button></div><p className="mt-4 text-sm leading-6 text-[#66796A]">{selectedOffer.details}</p>{selectedOffer.pointsCost ? <p className="mt-3 rounded-lg bg-[#FFF6E5] p-3 text-xs leading-5 text-[#765A24]">This offer costs <strong>{selectedOffer.pointsCost} Paw Points</strong>. Your {previewMode ? "preview" : "current"} balance is {samplePointsBalance} points.</p> : null}<p className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#66796A]">{previewMode ? "Sample offer only. Saving or redeeming it here does not contact the partner or reserve a service." : "Check the offer terms and expiry before claiming. The partner will verify your coupon code when you use it."}</p>{confirmingRedemption && <div className="mt-3 rounded-lg border border-[#E7D8B6] bg-[#FFFCF5] p-3 text-xs leading-5 text-[#765A24]">{previewMode ? `Confirm using ${selectedOffer.pointsCost} sample Paw Points for this coupon?` : `Confirm using ${selectedOffer.pointsCost} Paw Points? Points are deducted now. If unused, the coupon expires in 30 days and the points are returned.`}</div>}<div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" onClick={() => { setSelectedOffer(null); setConfirmingRedemption(false); }} className="rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Close</button>{selectedOffer.pointsCost ? confirmingRedemption ? <><button type="button" onClick={() => setConfirmingRedemption(false)} className="rounded-lg border border-[#CFE0D0] px-4 py-2.5 text-sm font-semibold text-[#58715D]">Not now</button><button type="button" onClick={() => redeemOffer(selectedOffer)} disabled={samplePointsBalance < selectedOffer.pointsCost} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">Confirm redemption</button></> : <button type="button" onClick={() => setConfirmingRedemption(true)} disabled={savedIds.includes(selectedOffer.id) || samplePointsBalance < selectedOffer.pointsCost} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{savedIds.includes(selectedOffer.id) ? "Already in wallet" : samplePointsBalance < selectedOffer.pointsCost ? "Not enough Paw Points" : `Redeem · ${selectedOffer.pointsCost} points`}</button> : <button type="button" onClick={() => saveOffer(selectedOffer)} className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Save coupon</button>}</div></section></div>}
      <span className="sr-only">Selected category: {category}</span>
    </div>
  );
}
