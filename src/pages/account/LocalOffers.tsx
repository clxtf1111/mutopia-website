import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BadgePercent, CheckCircle2, Clock3, Gift, MapPin, PawPrint, Search, ShieldCheck, Sparkles, Store } from "lucide-react";
import { Link } from "react-router-dom";
import { useAccountStore } from "@/components/account/accountStore";
import AccountContentContainer from "@/components/layout/AccountContentContainer";

type OfferCategory = "all" | "services" | "products" | "events";

const categories: { id: OfferCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "services", label: "Services" },
  { id: "products", label: "Products" },
  { id: "events", label: "Events" },
];

export default function LocalOffers() {
  const { pets, fetchPets } = useAccountStore();
  const [category, setCategory] = useState<OfferCategory>("all");
  const [view, setView] = useState<"discover" | "coupons">("discover");
  const [expandedCoupon, setExpandedCoupon] = useState<string | null>(null);
  const [activePetId, setActivePetId] = useState<number | null>(null);
  const activePet = useMemo(() => pets.find((pet) => pet.id === activePetId) ?? null, [pets, activePetId]);

  useEffect(() => {
    void fetchPets();
  }, [fetchPets]);

  useEffect(() => {
    if (!activePetId && pets.length > 0) setActivePetId(pets[0].id);
    if (activePetId && !pets.some((pet) => pet.id === activePetId)) setActivePetId(pets[0]?.id ?? null);
  }, [pets, activePetId]);

  return (
    <div className="pet-care-theme w-full min-h-full flex flex-col">
      <AccountContentContainer className="px-5 pb-8 sm:px-6 sm:pb-10 flex-1">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 font-comfortaa text-xs font-bold uppercase tracking-[0.13em] text-[#B56A35]"><MapPin className="size-4" aria-hidden="true" /> Local pet community</p>
            <h1 className="font-['Comfortaa:Bold',sans-serif] text-2xl font-bold text-[#315B42] sm:text-[30px]">Local offers & coupons</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Discover nearby offers, then keep the coupons you claim in your own wallet.</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#E8D4C0] bg-white px-3 py-1.5 text-xs font-semibold text-[#805A3E]"><Sparkles className="size-3.5" aria-hidden="true" /> Preview · offers not connected</span>
        </div>

        <nav className="mb-5 flex gap-2 border-b border-[#E3ECE3] pb-2" aria-label="Offers and coupon wallet">
          <button type="button" onClick={() => setView("discover")} aria-pressed={view === "discover"} className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${view === "discover" ? "bg-[#EAF4EA] text-[#3F7652]" : "text-[#66796A] hover:bg-[#F7FBF7]"}`}><MapPin className="mr-2 inline size-4" />Discover offers</button>
          <button type="button" onClick={() => setView("coupons")} aria-pressed={view === "coupons"} className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${view === "coupons" ? "bg-[#EAF4EA] text-[#3F7652]" : "text-[#66796A] hover:bg-[#F7FBF7]"}`}><Gift className="mr-2 inline size-4" />My coupons</button>
        </nav>

        {view === "coupons" ? (
          <section>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Your coupon wallet</h2><p className="mt-1 text-sm text-[#66796A]">Offers you save stay here for when you’re ready to use them.</p></div><span className="inline-flex items-center gap-2 rounded-full bg-[#F1F8F1] px-3 py-1.5 text-xs font-semibold text-[#416B4A]"><Gift className="size-3.5" /> Preview examples</span></div>
            <div className="mb-4 rounded-xl border border-[#D8E8D9] bg-[#F7FBF7] p-4 text-xs leading-5 text-[#66796A]">Claimed coupons have their own list, separate from the offers you skip or haven’t saved.</div>
            <div className="grid gap-3 md:grid-cols-2">
              {[
                { id: "grooming", title: "10% off a first grooming visit", partner: "Cedar Paws Studio", expiry: "Dec 31, 2026", details: "Valid for one in-store grooming visit in Vancouver. Show the saved coupon before service." },
                { id: "treats", title: "$5 off selected treats", partner: "Local Pet Pantry", expiry: "Jan 15, 2027", details: "Valid on selected dog treats while supplies last. One coupon per household." },
              ].map((coupon) => <article key={coupon.id} className="rounded-2xl border border-[#D8E8D9] bg-white p-4 shadow-sm sm:p-5"><div className="flex items-start justify-between gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><BadgePercent className="size-5" /></span><span className="rounded-full bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">Saved</span></div><h3 className="mt-3 font-comfortaa text-sm font-bold text-[#315B42]">{coupon.title}</h3><p className="mt-1 text-xs text-[#66796A]">{coupon.partner}</p><p className="mt-3 flex items-center gap-1 text-[11px] text-[#718174]"><Clock3 className="size-3.5" /> Expires {coupon.expiry}</p><button type="button" onClick={() => setExpandedCoupon(expandedCoupon === coupon.id ? null : coupon.id)} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#3F7652]">{expandedCoupon === coupon.id ? "Hide details" : "View use details"} <ArrowRight className="size-3.5" /></button>{expandedCoupon === coupon.id && <div className="mt-3 rounded-lg bg-[#F7FBF7] p-3 text-xs leading-5 text-[#607265]"><CheckCircle2 className="mr-1 inline size-3.5 text-[#4F8060]" />{coupon.details}</div>}</article>)}
            </div>
          </section>
        ) : <>

        <section className="mb-5 rounded-2xl border border-[#EFE4D9] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-[#FFF2E5] text-[#C56A25]"><PawPrint className="size-5" aria-hidden="true" /></span>
              <div><p className="text-xs font-semibold uppercase tracking-wide text-[#8B7E72]">Showing offers for</p><p className="mt-1 font-comfortaa text-sm font-bold text-[#4A3C2A]">{activePet?.name ?? "Your pets"}</p></div>
            </div>
            {pets.length > 1 && <label className="text-sm font-semibold text-[#5A4C40]">Change pet<select value={activePetId ?? ""} onChange={(event) => setActivePetId(Number(event.target.value))} className="ml-2 rounded-lg border border-[#E3D5C8] bg-white px-3 py-2 font-normal">{pets.map((pet) => <option key={pet.id} value={pet.id}>{pet.name}</option>)}</select></label>}
            <div className="inline-flex items-center gap-2 text-sm text-[#75685D]"><MapPin className="size-4 text-[#A95F2B]" aria-hidden="true" /> Metro Vancouver <button type="button" disabled className="text-xs font-semibold text-[#A95F2B] disabled:opacity-70">Change area later</button></div>
          </div>
        </section>

        <nav className="mb-5 flex gap-2 overflow-x-auto" aria-label="Filter local offers">
          {categories.map((item) => <button key={item.id} type="button" onClick={() => setCategory(item.id)} aria-pressed={category === item.id} className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${category === item.id ? "border-[#DE8A4C] bg-[#FFF2E5] text-[#9A4D1C]" : "border-[#E8DED4] bg-white text-[#6D6259] hover:border-[#DE8A4C]"}`}>{item.label}</button>)}
        </nav>

        <section className="rounded-2xl border border-dashed border-[#E5D4C5] bg-white px-5 py-12 text-center shadow-sm">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#FFF2E5] text-[#C56A25]"><Search className="size-6" aria-hidden="true" /></span>
          <h2 className="mt-4 font-comfortaa text-lg font-bold text-[#4A3C2A]">Local offers will appear here</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-[#75685D]">When nearby partners publish offers, Mutopia can match them by area and basic pet details such as type, size, or life stage. This preview has no live partner offers yet.</p>
          <div className="mx-auto mt-4 flex max-w-xl items-start gap-2 rounded-xl bg-[#FFFCF8] p-3 text-left text-xs leading-5 text-[#806F61]"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#A95F2B]" aria-hidden="true" /> Medical history and private care notes are not used for marketing recommendations.</div>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link to="/account/companion" className="inline-flex items-center gap-2 rounded-lg bg-[#DE6A07] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#C75C00]">Open Pet Companion <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link to="/grooming" className="inline-flex items-center gap-2 rounded-lg border border-[#D7B99D] bg-white px-4 py-2.5 text-sm font-bold text-[#8A542F] hover:bg-[#FFFCF8]"><Store className="size-4" aria-hidden="true" /> Browse grooming</Link>
          </div>
          <p className="sr-only">Selected category: {category}</p>
        </section>
        </>}
      </AccountContentContainer>
    </div>
  );
}
