import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, Check, ChevronRight, CircleUserRound, FileHeart, Gift, Megaphone, PawPrint, Plus, QrCode, Search, Scissors, Store, Upload, Users, X } from "lucide-react";
import { Link } from "react-router-dom";

type Tab = "pets" | "visits" | "offers";
type PetVisit = { date: string; provider: string; kind: string; source: "This salon" | "Owner-shared provider"; detail: string };
type PetRecord = { id: string; name: string; owner: string; email: string; phone: string; chip: string; breed: string; age: string; sex: string; weight: string; visits: PetVisit[] };
type OfferDraft = { id: string; title: string; audience: string; region: string; endsOn: string };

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
];

function PreviewBadge() {
  return <span className="rounded-full border border-[#D8E8D9] bg-[#F1F8F1] px-2.5 py-1 text-[10px] font-bold text-[#416B4A]">Sample preview</span>;
}

function VisitSource({ source }: { source: PetVisit["source"] }) {
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${source === "This salon" ? "bg-[#EAF4EA] text-[#416B4A]" : "bg-[#F3F6F3] text-[#68776A]"}`}>{source}</span>;
}

export default function PartnerWorkspacePreview() {
  const [tab, setTab] = useState<Tab>("pets");
  const [search, setSearch] = useState("");
  const [selectedPetId, setSelectedPetId] = useState("milo");
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [visitSaved, setVisitSaved] = useState(false);
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [title, setTitle] = useState("");
  const [audience, setAudience] = useState("All pets");
  const [region, setRegion] = useState("Vancouver");
  const [endsOn, setEndsOn] = useState("");
  const [offers, setOffers] = useState<OfferDraft[]>([{ id: "sample-1", title: "First visit coat-care package", audience: "Dogs · All sizes", region: "Vancouver", endsOn: "Dec 31, 2026" }]);

  const filteredPets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return samplePets;
    return samplePets.filter((pet) => [pet.name, pet.owner, pet.email, pet.phone, pet.chip].some((value) => value.toLowerCase().includes(q)));
  }, [search]);
  const selectedPet = samplePets.find((pet) => pet.id === selectedPetId) ?? samplePets[0];

  const saveOffer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim()) return;
    setOffers((items) => [{ id: `${Date.now()}`, title: title.trim(), audience, region: region.trim() || "Area to set", endsOn: endsOn || "No end date set" }, ...items]);
    setTitle(""); setEndsOn(""); setShowOfferForm(false); setTab("offers");
  };

  const renderVisitForm = () => showVisitForm && (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#183322]/35 p-0 sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowVisitForm(false); }}>
      <form onSubmit={(event) => { event.preventDefault(); setVisitSaved(true); setShowVisitForm(false); setTab("visits"); }} className="max-h-[92vh] w-full max-w-xl overflow-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6" aria-label="Grooming handoff record preview">
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-[#4E8060]">Salon handoff · sample form</p><h2 className="mt-1 font-comfortaa text-xl font-bold text-[#315B42]">Grooming check & visit summary</h2><p className="mt-1 text-sm text-[#66796A]">This is the final care handoff after an in-store service, not a booking.</p></div><button type="button" onClick={() => setShowVisitForm(false)} className="rounded-full p-2 text-[#627465] hover:bg-[#F1F8F1]" aria-label="Close"><X className="size-5" /></button></div>
        <label className="mt-5 block text-sm font-semibold text-[#45634D]">Pet profile<select className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm"><option>{selectedPet.name} · {selectedPet.owner}</option>{samplePets.filter((p) => p.id !== selectedPet.id).map((pet) => <option key={pet.id}>{pet.name} · {pet.owner}</option>)}</select></label>
        <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold text-[#45634D]">Coat & skin<textarea rows={3} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 font-normal" placeholder="Condition, tangles, dryness…" /></label><label className="text-sm font-semibold text-[#45634D]">Ears, eyes, teeth & paws<textarea rows={3} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 font-normal" placeholder="What did you observe?" /></label></div>
        <label className="mt-3 block text-sm font-semibold text-[#45634D]">Aftercare notes<textarea rows={2} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] px-3 py-2.5 font-normal" placeholder="Care tips to share with the owner" /></label>
        <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#A9C9AE] bg-[#F7FBF7] p-4 text-sm font-semibold text-[#45634D]"><Upload className="size-4 text-[#4F8060]" /> Add visit photos<input type="file" accept="image/*" multiple className="sr-only" /></label>
        <div className="mt-5 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => setShowVisitForm(false)} className="rounded-lg border border-[#D8E8D9] px-4 py-2.5 text-sm font-semibold text-[#52755A]">Cancel</button><button type="submit" className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Save preview summary</button></div>
      </form>
    </div>
  );

  return (
    <div className="min-h-[70vh] bg-[#F4F8F4] px-4 pb-24 pt-6 sm:px-6 sm:pb-8 sm:pt-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#4E8060]"><Store className="size-4" aria-hidden="true" /> Partner workspace · In-store grooming salon</p>
            <h1 className="font-comfortaa text-2xl font-bold text-[#315B42] sm:text-3xl">Cedar Paws Studio</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#66796A]">Pet profiles and promotions for your salon. Complete a grooming summary when the owner collects their pet.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2"><PreviewBadge /><Link to="/partner/join" className="inline-flex items-center gap-1 rounded-lg border border-[#CFE3D2] bg-white px-3 py-2 text-xs font-bold text-[#3F7652] hover:bg-[#F7FBF7]">Change partner type <ChevronRight className="size-3.5" /></Link></div>
        </div>

        <div className="mb-5 grid gap-3 rounded-2xl border border-[#D8E8D9] bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
          <div className="flex items-start gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EA] text-[#4F8060]"><QrCode className="size-5" /></span><div><h2 className="font-comfortaa text-sm font-bold text-[#315B42]">At-pickup grooming handoff</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">Scan the owner’s pet QR, review the pet profile they share, and save this visit’s check and aftercare summary.</p></div></div>
          <button type="button" onClick={() => { setVisitSaved(false); setShowVisitForm(true); }} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#315F42]"><QrCode className="size-4" /> Scan pet QR</button>
        </div>

        {visitSaved && <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#CFE3D2] bg-[#F1F8F1] px-4 py-3 text-sm text-[#416B4A]"><Check className="size-4" /> Preview visit summary saved for this screen.</div>}

        <div className="md:grid md:grid-cols-[220px_minmax(0,1fr)] md:gap-5">
          <aside className="mb-4 hidden rounded-xl border border-[#E1EAE1] bg-white p-3 md:block">
            <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#819184]">Salon workspace</p>
            <nav className="grid gap-1" aria-label="Salon workspace sections">{navItems.map(({ id, title: label, icon: Icon }) => <button type="button" key={id} onClick={() => setTab(id)} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold ${tab === id ? "bg-[#EAF4EA] text-[#3F7652]" : "text-[#607265] hover:bg-[#F7FBF7]"}`}><Icon className="size-4" />{label}</button>)}</nav>
            <div className="mt-4 border-t border-[#E8EFE8] pt-4"><div className="flex items-center gap-2 text-xs font-semibold text-[#758779]"><Gift className="size-4 text-[#6F9876]" /> Partner points</div><p className="mt-2 font-comfortaa text-lg font-bold text-[#315B42]">120 <span className="text-[10px] font-normal">preview</span></p><p className="mt-1 text-[10px] leading-4 text-[#87968A]">Use the future rewards program to promote local offers.</p></div>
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
                    <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-center gap-3"><span className="flex size-12 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><PawPrint className="size-6" /></span><div><h3 className="font-comfortaa text-lg font-bold text-[#315B42]">{selectedPet.name}</h3><p className="text-xs text-[#66796A]">{selectedPet.breed} · {selectedPet.age}</p></div></div><button type="button" className="text-xs font-bold text-[#3F7652]">Edit profile</button></div>
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{[["Sex", selectedPet.sex],["Weight", selectedPet.weight],["Microchip", selectedPet.chip]].map(([label, value]) => <div key={label} className="rounded-lg bg-[#F7FBF7] p-3"><p className="text-[10px] font-semibold text-[#829184]">{label}</p><p className="mt-1 break-words text-xs font-semibold text-[#45634D]">{value}</p></div>)}</div>
                    <div className="mt-4 rounded-xl border border-[#E2ECE2] p-3"><div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#4E8060]"><CircleUserRound className="size-4" /> Owner contact</div><p className="mt-2 text-sm font-semibold text-[#315B42]">{selectedPet.owner}</p><p className="mt-1 text-xs text-[#66796A]">{selectedPet.email} · {selectedPet.phone}</p><p className="mt-2 text-[10px] leading-4 text-[#829184]">Owner and pet can be searched in either direction. The pet record stays independent if its owner changes.</p></div>
                    <div className="mt-4"><div className="flex items-center justify-between gap-2"><h4 className="font-comfortaa text-sm font-bold text-[#315B42]">Care history shared with this salon</h4><span className="text-[10px] text-[#829184]">Owner permission</span></div><div className="mt-2 space-y-2">{selectedPet.visits.map((visit) => <div key={`${visit.date}-${visit.provider}`} className="rounded-lg border border-[#E6EDE6] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold text-[#45634D]">{visit.date} · {visit.kind}</span><VisitSource source={visit.source} /></div><p className="mt-1 text-xs font-bold text-[#315B42]">{visit.provider}</p><p className="mt-1 text-[10px] leading-4 text-[#718174]">{visit.detail}</p></div>)}</div><button type="button" onClick={() => { setVisitSaved(false); setShowVisitForm(true); }} className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-[#3F7652]">Add salon visit summary <ArrowRight className="size-3.5" /></button></div>
                  </article>}
                </div>
                <p className="mt-4 border-t border-[#E8EFE8] pt-3 text-[10px] leading-4 text-[#819184]">External salon or mobile-groomer history appears only when the owner shares it. This salon’s visit records remain separately attributed to Cedar Paws Studio.</p>
              </section>
            )}

            {tab === "visits" && (
              <section className="rounded-xl border border-[#E1EAE1] bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Service handoff</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Salon visit records</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">Grooming checks and aftercare summaries from services completed at your salon.</p></div><button type="button" onClick={() => { setVisitSaved(false); setShowVisitForm(true); }} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white"><Plus className="size-4" /> Record handoff</button></div>
                {visitSaved && <p className="mb-3 rounded-lg bg-[#F1F8F1] p-3 text-xs font-semibold text-[#416B4A]">A sample visit report was saved for this preview.</p>}
                <div className="space-y-2">{samplePets.flatMap((pet) => pet.visits.filter((visit) => visit.source === "This salon").map((visit) => ({ pet, visit }))).map(({ pet, visit }) => <article key={`${pet.id}-${visit.date}`} className="flex flex-col gap-3 rounded-xl border border-[#E5ECE5] p-4 sm:flex-row sm:items-center"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Scissors className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{pet.name} · {visit.kind}</h3><VisitSource source={visit.source} /></div><p className="mt-1 text-xs text-[#66796A]">{pet.owner} · {visit.date} · {visit.detail}</p></div><button type="button" onClick={() => { setSelectedPetId(pet.id); setTab("pets"); }} className="text-left text-xs font-bold text-[#3F7652]">Open pet record</button></article>)}</div>
                <div className="mt-4 rounded-lg bg-[#F7FBF7] p-3 text-[10px] leading-4 text-[#718174]"><CalendarDays className="mr-1 inline size-3.5" /> This view records completed visits; it does not manage appointments or online booking.</div>
              </section>
            )}

            {tab === "offers" && (
              <section className="rounded-xl border border-[#E1EAE1] bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="mb-1 text-xs font-bold uppercase tracking-wide text-[#4E8060]">Second main workspace</p><h2 className="font-comfortaa text-lg font-bold text-[#315B42]">Promotions for local pet families</h2><p className="mt-1 text-xs leading-5 text-[#66796A]">Offer a service, product, or event and choose the area, dates, and pets it suits.</p></div><button type="button" onClick={() => setShowOfferForm((open) => !open)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#BDD4C0] px-4 py-2.5 text-sm font-bold text-[#3F7652] hover:bg-[#F7FBF7]"><Plus className="size-4" /> New promotion</button></div>
                <div className="mb-4 rounded-lg border border-[#E3ECE3] bg-[#F7FBF7] px-3 py-2 text-[10px] leading-4 text-[#718174]">Promotion delivery, points spending, and performance reporting are preview-only and not connected.</div>
                {showOfferForm && <form onSubmit={saveOffer} className="mb-4 grid gap-3 rounded-xl border border-[#D8E8D9] bg-[#FBFDFB] p-4 sm:grid-cols-2"><label className="text-xs font-semibold text-[#45634D]">Promotion name<input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Senior coat-care offer" className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label><label className="text-xs font-semibold text-[#45634D]">Best fit<select value={audience} onChange={(event) => setAudience(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal"><option>All pets</option><option>Dogs · all sizes</option><option>Small dogs</option><option>Senior pets</option><option>Cats</option></select></label><label className="text-xs font-semibold text-[#45634D]">Area<input value={region} onChange={(event) => setRegion(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label><label className="text-xs font-semibold text-[#45634D]">Ends on<input type="date" value={endsOn} onChange={(event) => setEndsOn(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#D8E8D9] bg-white px-3 py-2.5 text-sm font-normal" /></label><div className="flex flex-wrap items-center gap-3 sm:col-span-2"><button type="submit" className="rounded-lg bg-[#3F7652] px-4 py-2.5 text-sm font-bold text-white">Save preview draft</button><button type="button" onClick={() => setShowOfferForm(false)} className="text-sm font-semibold text-[#718174]">Cancel</button><span className="text-[10px] text-[#829184]">This does not publish the offer.</span></div></form>}
                <div className="space-y-2">{offers.map((offer) => <article key={offer.id} className="flex flex-col gap-3 rounded-xl border border-[#E5ECE5] p-4 sm:flex-row sm:items-center"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4EA] text-[#4F8060]"><Megaphone className="size-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-comfortaa text-sm font-bold text-[#315B42]">{offer.title}</h3><span className="rounded-full bg-[#F1F8F1] px-2 py-0.5 text-[9px] font-bold text-[#416B4A]">Preview offer</span></div><p className="mt-1 text-xs text-[#66796A]">{offer.region} · {offer.audience} · Ends {offer.endsOn}</p></div><button type="button" className="text-left text-xs font-bold text-[#3F7652]">Edit details</button></article>)}</div>
                <div className="mt-4 flex items-center gap-2 rounded-lg bg-[#F7FBF7] p-3 text-[10px] leading-4 text-[#718174]"><Gift className="size-4 shrink-0 text-[#6F9876]" /> Partner points can later be used to promote eligible local offers.</div>
              </section>
            )}
          </main>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-[#DCE7DC] bg-white/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-2px_12px_rgba(30,60,40,.08)] md:hidden" aria-label="Mobile salon navigation">
        <button type="button" onClick={() => setTab("pets")} className={`py-1 text-[10px] font-semibold ${tab === "pets" ? "text-[#3F7652]" : "text-[#738275]"}`}><PawPrint className="mx-auto mb-0.5 size-5" />Pets</button>
        <button type="button" onClick={() => setTab("visits")} className={`py-1 text-[10px] font-semibold ${tab === "visits" ? "text-[#3F7652]" : "text-[#738275]"}`}><FileHeart className="mx-auto mb-0.5 size-5" />Visits</button>
        <button type="button" onClick={() => { setVisitSaved(false); setShowVisitForm(true); }} className="py-1 text-[10px] font-semibold text-white"><span className="mx-auto mb-0.5 flex size-9 -translate-y-3 items-center justify-center rounded-full bg-[#3F7652] shadow-md"><QrCode className="size-4" /></span><span className="-mt-3 block">Scan QR</span></button>
        <button type="button" onClick={() => setTab("offers")} className={`py-1 text-[10px] font-semibold ${tab === "offers" ? "text-[#3F7652]" : "text-[#738275]"}`}><Megaphone className="mx-auto mb-0.5 size-5" />Promotions</button>
      </nav>
      {renderVisitForm()}
    </div>
  );
}
